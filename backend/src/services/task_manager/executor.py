"""
Task Executor - Provider 调用与参数处理

负责：
1. 调用 AI 服务提供商
2. 参数清理和转换
3. 音乐/歌词生成的模式分发
"""

import logging
from typing import Any, Dict

from src.models.entities import TaskDB
from src.services.provider.base import TaskStatus
from src.services.provider.registry import ModelRegistry, ModelType
from src.utils.errors import GenerationFailedException

from .polling import extract_result, poll_provider_task

logger = logging.getLogger(__name__)


async def call_provider(task_db: TaskDB, user_id: str | None = None) -> Dict[str, Any]:
    """调用 AI 服务提供商

    Args:
        task_db: 任务数据库对象
        user_id: 用户 ID，用于获取用户的 API key

    Returns:
        Dict: 生成结果

    Raises:
        GenerationFailedException: 调用失败
    """
    service = _resolve_service(task_db)

    # 清理参数：移除非 provider 需要的字段
    provider_params = prepare_provider_params(task_db.params, task_db.type)

    # 添加 user_id 到 provider_params，用于获取用户管理的 API key
    if task_db.user_id:
        provider_params["user_id"] = task_db.user_id

    # 调用服务
    response = await _dispatch_generation(service, task_db, provider_params)

    # 检查是否是异步任务（需要轮询）
    if hasattr(response, "status") and response.status in [TaskStatus.PENDING, TaskStatus.QUEUED]:
        if hasattr(response, "task_id") and response.task_id:
            provider_tid = str(response.task_id).strip()
            if not provider_tid:
                logger.warning(f"Provider returned invalid task_id: {response.task_id!r} for task {task_db.id}")
            else:
                logger.info(f"Task {task_db.id} is async, provider task_id: {provider_tid}, status: {response.status}")
                task_db.provider_task_id = provider_tid

                poll_interval, poll_attempts = _get_poll_config(service, task_db)
                response = await poll_provider_task(
                    service,
                    provider_tid,
                    task_db.type,
                    max_attempts=poll_attempts,
                    interval=poll_interval,
                    user_id=task_db.user_id,
                )

    result = extract_result(response, task_db.type)

    if result.get("error"):
        raise GenerationFailedException(result["error"])

    return result


def _resolve_service(task_db: TaskDB) -> Any:
    """根据任务类型解析对应的服务实例"""
    service = ModelRegistry.get(task_db.model)
    if service:
        return service

    type_to_model_type = {
        "image": ModelType.IMAGE,
        "video": ModelType.VIDEO,
        "audio": ModelType.AUDIO,
        "music": ModelType.MUSIC,
    }

    model_type = type_to_model_type.get(task_db.type)
    if model_type:
        service = ModelRegistry.get_default(model_type)
        if service:
            return service

    if not service:
        raise GenerationFailedException(f"No service found for model {task_db.model}")
    return service


async def _dispatch_generation(service: Any, task_db: TaskDB, provider_params: Dict[str, Any]) -> Any:
    """根据任务类型分发到对应的生成方法"""
    if task_db.type in ("image", "video", "audio"):
        return await service.generate(**provider_params)

    if task_db.type == "music":
        generation_mode = provider_params.get("generation_mode")
        if generation_mode == "lyrics":
            return await _generate_lyrics(service, provider_params)
        return await service.generate(**provider_params)

    raise GenerationFailedException(f"Unsupported task type: {task_db.type}")


async def _generate_lyrics(service: Any, provider_params: Dict[str, Any]) -> Dict[str, Any]:
    """生成歌词"""
    if not hasattr(service, "generate_lyrics"):
        raise GenerationFailedException(f"Service {service.__class__.__name__} does not support lyrics generation")

    extras = {
        k: v
        for k, v in provider_params.items()
        if k not in {"generation_mode", "prompt", "lyrics_mode", "seed_lyrics", "title"}
    }
    lyrics_data = await service.generate_lyrics(
        prompt=provider_params.get("prompt", "") or "",
        mode=provider_params.get("lyrics_mode", "write_full_song"),
        lyrics=provider_params.get("seed_lyrics"),
        title=provider_params.get("title"),
        **extras,
    )
    return {
        "mode": "lyrics",
        "song_title": (lyrics_data or {}).get("song_title"),
        "style_tags": (lyrics_data or {}).get("style_tags"),
        "lyrics": (lyrics_data or {}).get("lyrics", ""),
    }


def _get_poll_config(service: Any, task_db: TaskDB) -> tuple[int, int]:
    """根据服务和任务类型获取轮询配置"""
    poll_interval = 5
    poll_attempts = 120

    service_module = getattr(service.__class__, "__module__", "")
    if task_db.type == "video" and "provider.minimax" in service_module:
        poll_interval = 10
        poll_attempts = 180

    return poll_interval, poll_attempts


def prepare_provider_params(params: Dict[str, Any], task_type: str) -> Dict[str, Any]:
    """准备传递给 Provider 的参数

    清理和转换：
    1. 移除非 provider 需要的元数据字段
    2. 确保 prompt 是字符串（不是 None）
    3. 合并 extra_params
    4. 特定类型的参数规范化
    """
    metadata_fields = {"model", "provider", "source", "source_id", "project_id", "storyboard_id"}

    cleaned = {}
    extra_params = {}

    for key, value in params.items():
        if value is None:
            continue
        if key == "extra_params" and isinstance(value, dict):
            extra_params = value
            continue
        if key in metadata_fields:
            continue
        cleaned[key] = value

    for key, value in extra_params.items():
        if value is not None and key not in metadata_fields:
            cleaned[key] = value

    if "prompt" not in cleaned or cleaned.get("prompt") is None:
        cleaned["prompt"] = ""

    if task_type == "video":
        if "duration" in cleaned and isinstance(cleaned["duration"], int):
            cleaned["duration"] = cleaned["duration"]
        _normalize_video_image_params(cleaned)
        _normalize_video_audio_params(cleaned)

    return cleaned


def _normalize_video_audio_params(params: Dict[str, Any]) -> None:
    """统一处理视频生成的音频参数"""
    audios = []
    if params.get("audio_inputs") and isinstance(params["audio_inputs"], list):
        audios.extend(params["audio_inputs"])
    if audios:
        params["audio_inputs"] = audios


def _normalize_video_image_params(params: Dict[str, Any]) -> None:
    """统一处理视频生成的图片参数"""
    images = []
    if params.get("image_inputs") and isinstance(params["image_inputs"], list):
        images.extend(params["image_inputs"])
    if images:
        params["image_inputs"] = images
