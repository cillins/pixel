"""
Task Polling - 异步任务轮询与结果提取

负责：
1. 轮询 Provider 的异步任务直到完成
2. 从 Provider 响应中提取结果，转换为前端期望的格式
"""

import asyncio
import logging
from typing import Any, Dict, Optional

from src.services.provider.base import TaskStatus
from src.utils.errors import GenerationFailedException

logger = logging.getLogger(__name__)


async def poll_provider_task(
    service: Any,
    provider_task_id: str,
    task_type: str,
    max_attempts: int = 120,
    interval: int = 5,
    user_id: Optional[str] = None,
) -> Any:
    """轮询 Provider 的异步任务直到完成

    Args:
        service: Provider 服务实例
        provider_task_id: Provider 返回的任务 ID
        task_type: 任务类型
        max_attempts: 最大轮询次数（默认 120 次 = 10 分钟）
        interval: 轮询间隔（秒，默认 5 秒）
        user_id: 用户 ID，用于获取用户的 API key

    Returns:
        ServiceResponse: 完成后的响应

    Raises:
        GenerationFailedException: 任务失败或超时
    """
    attempts = 0

    while attempts < max_attempts:
        attempts += 1

        try:
            response = await service.check_status(provider_task_id, user_id=user_id)

            if hasattr(response, "status"):
                status = response.status

                if status == TaskStatus.SUCCEEDED:
                    logger.info(f"Provider task {provider_task_id} completed successfully after {attempts} attempts")
                    return response

                elif status == TaskStatus.FAILED:
                    error_msg = getattr(response, "error", "Unknown error")
                    logger.error(f"Provider task {provider_task_id} failed: {error_msg}")
                    raise GenerationFailedException(f"Provider task failed: {error_msg}")

                elif status in [TaskStatus.PENDING, TaskStatus.PROCESSING, TaskStatus.QUEUED]:
                    if attempts % 6 == 0:
                        logger.info(
                            f"Provider task {provider_task_id} still {status.value}, attempt {attempts}/{max_attempts}"
                        )
                    await asyncio.sleep(interval)
                    continue

                else:
                    logger.warning(f"Provider task {provider_task_id} has unknown status: {status}")
                    await asyncio.sleep(interval)
                    continue

            else:
                logger.error(f"Provider task {provider_task_id} response has no status: {response}")
                raise GenerationFailedException("Invalid response from provider")

        except GenerationFailedException:
            raise

        except Exception as e:
            logger.warning(f"Error polling provider task {provider_task_id} (attempt {attempts}): {e}")
            await asyncio.sleep(interval)
            continue

    raise GenerationFailedException(
        f"Provider task {provider_task_id} timed out after {max_attempts * interval} seconds"
    )


def extract_result(response: Any, task_type: str) -> Dict[str, Any]:
    """从响应中提取结果，转换为前端期望的格式"""
    # ServiceResponse 对象：检查错误状态
    if hasattr(response, "status") and hasattr(response, "error"):
        error_msg = getattr(response, "error", None)
        status = getattr(response, "status", None)
        if error_msg or status == TaskStatus.FAILED:
            return {
                "error": error_msg or "Generation failed",
                "status": status.value if status else "failed",
                "task_id": getattr(response, "task_id", None),
                "meta": getattr(response, "meta", None),
            }

    # ServiceResponse 对象：提取结果
    if hasattr(response, "results") and response.results:
        urls = [r.url for r in response.results if hasattr(r, "url") and r.url]

        result: Dict[str, Any] = {
            "urls": urls,
            "task_id": getattr(response, "task_id", None),
            "meta": getattr(response, "meta", None),
        }

        if response.results and len(response.results) > 0:
            first_result = response.results[0]
            if hasattr(first_result, "usage") and first_result.usage:
                result["usage"] = first_result.usage
            if hasattr(first_result, "actual_prompt"):
                result["actual_prompt"] = first_result.actual_prompt

        return result

    # 字典格式
    if isinstance(response, dict):
        if "urls" in response:
            return response

        if "results" in response:
            urls = []
            for r in response["results"]:
                if isinstance(r, dict) and "url" in r:
                    urls.append(r["url"])
                elif hasattr(r, "url"):
                    urls.append(r.url)
            return {"urls": urls, **{k: v for k, v in response.items() if k != "results"}}

        return response

    return {"raw_response": str(response)}
