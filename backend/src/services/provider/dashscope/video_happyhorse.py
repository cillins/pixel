"""
HappyHorse Video Generation Service

Handles HappyHorse 1.0 video generation via DashScope API.
Supports: Text-to-Video, Image-to-Video, Reference-to-Video, Video Edit.

All variants use a unified `media[]` array format, distinct from WanVideoService.
"""

import logging
from typing import Optional

import httpx

from src.services.provider.base import (
    BaseVideoService,
    GenerationResult,
    ServiceResponse,
    TaskStatus,
    map_provider_status,
)
from src.services.storage_service import storage_manager
from src.utils.image_processing import resolve_image_param

logger = logging.getLogger(__name__)

ENDPOINT = "https://dashscope.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis"
TASK_ENDPOINT = "https://dashscope.aliyuncs.com/api/v1/tasks/{task_id}"


class HappyHorseVideoService(BaseVideoService):
    """HappyHorse Video Generation Service (DashScope)."""

    def __init__(self, model_name: str = "happyhorse-video", api_key: Optional[str] = None, **kwargs):
        super().__init__(model_name, api_key=api_key, **kwargs)
        if not api_key:
            logger.warning("API Key is not set. HappyHorse video generation will fail.")

    # ------------------------------------------------------------------ #
    #  generate                                                           #
    # ------------------------------------------------------------------ #
    async def generate(self, prompt: str, **kwargs) -> ServiceResponse:
        """Generate video via HappyHorse API.

        Supports:
        - Text-to-Video (T2V): prompt only
        - Image-to-Video (I2V): prompt + image_inputs[0] as first_frame
        - Reference-to-Video (R2V): prompt + image_inputs / video_inputs as references
        - Video Edit (V2V): video_inputs[0] + optional image_inputs as style refs
        """
        user_id = kwargs.get("user_id")
        api_key = self.get_effective_api_key(user_id)
        if not api_key:
            return ServiceResponse(status=TaskStatus.FAILED, error="API key not configured")

        # --- Normalize inputs ---
        raw_images = kwargs.get("image_inputs") or []
        image_inputs = [raw_images] if isinstance(raw_images, str) else raw_images

        raw_videos = kwargs.get("video_inputs") or []
        video_inputs = [raw_videos] if isinstance(raw_videos, str) else raw_videos

        # Resolve URLs
        image_inputs = [resolve_image_param(img) for img in image_inputs]
        video_inputs = [storage_manager.sign_url(v) for v in video_inputs if v]

        # --- Determine actual model via variants ---
        actual_model = self.model_name
        variants = getattr(self, "config", {}).get("variants")

        if variants:
            is_edit_model = "video-edit" in self.model_name or "videoedit" in self.model_name

            if video_inputs and not is_edit_model:
                # Video inputs without explicit edit model -> reference-to-video
                actual_model = variants.get("r2v", actual_model)
            elif video_inputs and is_edit_model:
                # Explicit edit model -> video-to-video
                actual_model = variants.get("v2v", actual_model)
            elif image_inputs:
                actual_model = variants.get("i2v", actual_model)
            else:
                actual_model = variants.get("t2v", actual_model)

        # --- Build media array ---
        media = []

        is_r2v = "r2v" in actual_model
        is_v2v = "video-edit" in actual_model or "videoedit" in actual_model

        if is_v2v:
            # Video edit: video first, then optional reference images
            for v in video_inputs:
                media.append({"type": "video", "url": v})
            for img in image_inputs[:5]:
                media.append({"type": "reference_image", "url": img})
        elif is_r2v:
            # Reference-to-video: images + videos as references
            for img in image_inputs[:9]:
                media.append({"type": "reference_image", "url": img})
            for v in video_inputs[:3]:
                media.append({"type": "reference_video", "url": v})
        elif image_inputs:
            # I2V: first frame
            media.append({"type": "first_frame", "url": image_inputs[0]})

        # --- Build input ---
        input_data: dict = {"prompt": prompt}
        if media:
            input_data["media"] = media

        # --- Build parameters ---
        parameters: dict = {}

        if kwargs.get("resolution"):
            parameters["resolution"] = kwargs["resolution"]

        # HappyHorse uses ratio parameter for aspect ratio
        aspect_ratio = kwargs.get("aspect_ratio")
        if aspect_ratio:
            parameters["ratio"] = aspect_ratio

        duration = kwargs.get("duration")
        if duration is not None:
            parameters["duration"] = int(duration)
        else:
            parameters["duration"] = 5

        parameters["watermark"] = kwargs.get("watermark", True)

        if "seed" in kwargs and kwargs["seed"] is not None:
            parameters["seed"] = int(kwargs["seed"])

        # Video edit specific: audio_setting
        if is_v2v:
            audio_setting = kwargs.get("audio_setting", "auto")
            parameters["audio_setting"] = audio_setting

        payload = {"model": actual_model, "input": input_data, "parameters": parameters}

        # --- Submit async task ---
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "X-DashScope-Async": "enable",
        }

        try:
            logger.info(f"HappyHorse video gen: model={actual_model} (base={self.model_name})")
            async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=60.0)) as client:
                response = await client.post(ENDPOINT, headers=headers, json=payload)
                if response.status_code != 200:
                    logger.error(f"HappyHorse API Error: {response.status_code} - {response.text}")
                    response.raise_for_status()
                result_json = response.json()

            output = result_json.get("output", {})
            task_id = output.get("task_id")
            return ServiceResponse(
                status=TaskStatus.PENDING,
                task_id=task_id,
                meta={"request_id": result_json.get("request_id")},
            )
        except Exception as e:
            logger.error(f"HappyHorse video gen failed: {e}")
            raise RuntimeError(f"HappyHorse Video Service Error: {e}")

    # ------------------------------------------------------------------ #
    #  check_status                                                       #
    # ------------------------------------------------------------------ #
    async def check_status(self, task_id: str, user_id: Optional[str] = None) -> ServiceResponse:
        """Check async task status (same endpoint as all DashScope models)."""
        api_key = self.get_effective_api_key(user_id)
        if not api_key:
            return ServiceResponse(status=TaskStatus.FAILED, error="API key not configured")

        url = TASK_ENDPOINT.format(task_id=task_id)
        headers = {"Authorization": f"Bearer {api_key}"}

        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(30.0, connect=60.0)) as client:
                response = await client.get(url, headers=headers)
                if response.status_code != 200:
                    logger.error(f"HappyHorse task check error: {response.status_code} - {response.text}")
                    response.raise_for_status()
                result_json = response.json()

            output = result_json.get("output", {})
            usage = result_json.get("usage", {})
            status_str = output.get("task_status", "UNKNOWN")
            status = map_provider_status("dashscope", status_str)

            error_msg = None
            if status == TaskStatus.FAILED:
                code = output.get("code", "UnknownCode")
                message = output.get("message", "Unknown Error")
                error_msg = f"{code}: {message}"

            results = []
            video_url = output.get("video_url")
            if video_url:
                results.append(GenerationResult(url=video_url, usage=usage))

            return ServiceResponse(
                status=status,
                task_id=task_id,
                results=results,
                error=error_msg,
                meta={"request_id": result_json.get("request_id")},
            )
        except Exception as e:
            logger.error(f"HappyHorse task check failed: {e}")
            raise
