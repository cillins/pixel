"""
密码重置 API 路由

提供密码忘记、验证令牌、重置密码等接口。
从 auth.py 中拆分出来，降低单文件复杂度。
"""

import logging
import secrets
from datetime import datetime
from typing import Optional

from fastapi import APIRouter
from pydantic import BaseModel, EmailStr, Field

from src.config.settings import NODE_ENV, REDIS_ENABLED
from src.models.schemas import ResponseModel
from src.services.email_service import email_service
from src.services.token_blacklist_service import get_token_blacklist_service
from src.services.user_service import user_service
from src.utils.errors import AppException, ErrorCode

logger = logging.getLogger(__name__)
router = APIRouter(tags=["认证"])


# ===== Request Models =====


class ForgotPasswordRequest(BaseModel):
    """忘记密码请求"""

    email: EmailStr = Field(..., description="用户邮箱")


class ResetPasswordRequest(BaseModel):
    """重置密码请求"""

    token: str = Field(..., description="重置令牌")
    new_password: str = Field(..., min_length=6, description="新密码")


class VerifyResetTokenRequest(BaseModel):
    """验证重置令牌请求"""

    token: str = Field(..., description="重置令牌")


# ===== Token Storage (Redis or memory fallback) =====

_reset_tokens: dict = {}  # In-memory fallback {token: {"user_id": str, "expires": float}}
_redis_client = None


async def _get_redis_client():
    """Get or create a shared Redis client with connection pooling."""
    global _redis_client
    if _redis_client is None:
        import redis.asyncio as aioredis

        from src.config.settings import REDIS_URL

        _redis_client = aioredis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True, max_connections=10)
    return _redis_client


async def _store_reset_token(token: str, user_id: str, expires_in: int = 3600) -> None:
    """Store reset token in Redis or memory"""
    if REDIS_ENABLED:
        try:
            redis_client = await _get_redis_client()
            await redis_client.setex(f"pwd_reset:{token}", expires_in, user_id)
            return
        except Exception as e:
            logger.warning(f"Redis not available for reset token, using memory: {e}")

    _reset_tokens[token] = {"user_id": user_id, "expires": datetime.now().timestamp() + expires_in}


async def _get_reset_token_user_id(token: str) -> Optional[str]:
    """Get user_id from reset token"""
    if REDIS_ENABLED:
        try:
            redis_client = await _get_redis_client()
            user_id = await redis_client.get(f"pwd_reset:{token}")
            return user_id
        except Exception as e:
            logger.warning(f"Redis get reset token failed, falling back to memory: {e}")

    token_data = _reset_tokens.get(token)
    if token_data:
        if token_data["expires"] > datetime.now().timestamp():
            return token_data["user_id"]
        else:
            del _reset_tokens[token]
    return None


async def _delete_reset_token(token: str) -> None:
    """Delete reset token"""
    if REDIS_ENABLED:
        try:
            redis_client = await _get_redis_client()
            await redis_client.delete(f"pwd_reset:{token}")
            return
        except Exception as e:
            logger.warning(f"Redis delete reset token failed, falling back to memory: {e}")

    if token in _reset_tokens:
        del _reset_tokens[token]


def _generate_reset_token() -> str:
    """Generate secure reset token"""
    return secrets.token_urlsafe(32)


# ===== Routes =====


@router.post("/forgot-password", response_model=ResponseModel)
async def forgot_password(request: ForgotPasswordRequest):
    """
    请求密码重置

    发送密码重置邮件。
    令牌有效期为 1 小时。
    """
    try:
        user = await user_service.get_user_by_email(request.email)
        if not user:
            logger.info(f"Password reset requested for non-existent email: {request.email}")
            return ResponseModel(message="If the email exists, a reset link has been sent")

        token = _generate_reset_token()
        await _store_reset_token(token, user.id, expires_in=3600)

        email_result = await email_service.send_password_reset(
            to_email=user.email, username=user.username, reset_token=token, expires_in=1
        )

        if email_result["success"]:
            logger.info(f"Password reset email sent to {user.email}")
            return ResponseModel(message="Password reset email sent")
        else:
            logger.warning(f"Failed to send reset email: {email_result.get('error')}")

            if NODE_ENV == "production":
                return ResponseModel(message="Failed to send reset email. Please try again later.")
            else:
                return ResponseModel(
                    data={
                        "message": "Password reset email sent",
                        "reset_token": token,
                        "expires_in": 3600,
                        "email_error": email_result.get("error"),
                    }
                )

    except Exception as e:
        logger.error(f"Forgot password error: {e}")
        raise AppException(
            message="Failed to process password reset request", code=ErrorCode.UNKNOWN_ERROR, status_code=500
        )


@router.post("/verify-reset-token", response_model=ResponseModel)
async def verify_reset_token(request: VerifyResetTokenRequest):
    """
    验证密码重置令牌

    检查令牌是否有效，用于前端重置密码页面验证。
    """
    try:
        user_id = await _get_reset_token_user_id(request.token)

        if not user_id:
            raise AppException(
                message="Invalid or expired reset token", code=ErrorCode.INVALID_PARAMETER, status_code=400
            )

        user = await user_service.get_user_by_id(user_id)
        if not user:
            raise AppException(message="User not found", code=ErrorCode.INVALID_PARAMETER, status_code=400)

        return ResponseModel(data={"valid": True, "user_id": user_id, "email": user.email})

    except AppException:
        raise
    except Exception as e:
        logger.error(f"Verify reset token error: {e}")
        raise AppException(message="Failed to verify reset token", code=ErrorCode.UNKNOWN_ERROR, status_code=500)


@router.post("/reset-password", response_model=ResponseModel)
async def reset_password(request: ResetPasswordRequest):
    """
    重置密码

    使用有效的重置令牌设置新密码，并撤销该用户所有 Token。
    """
    try:
        user_id = await _get_reset_token_user_id(request.token)

        if not user_id:
            raise AppException(
                message="Invalid or expired reset token", code=ErrorCode.INVALID_PARAMETER, status_code=400
            )

        updated_user = await user_service.update_user(user_id, password=request.new_password)

        if not updated_user:
            raise AppException(message="User not found", code=ErrorCode.INVALID_PARAMETER, status_code=400)

        await _delete_reset_token(request.token)
        await get_token_blacklist_service().revoke_all_user_tokens(user_id, reason="password_reset")
        await user_service.invalidate_user_cache(user_id)

        logger.info(f"Password reset successful for user {updated_user.username}")

        return ResponseModel(
            message="Password reset successful", data={"user_id": updated_user.id, "email": updated_user.email}
        )

    except AppException:
        raise
    except Exception as e:
        logger.error(f"Reset password error: {e}")
        raise AppException(message="Failed to reset password", code=ErrorCode.UNKNOWN_ERROR, status_code=500)
