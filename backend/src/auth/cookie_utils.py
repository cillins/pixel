"""
Cookie 认证工具模块

提供认证相关的 cookie 设置、清除和读取功能。
将 refresh token 存储在 HttpOnly cookie 中，防止 XSS 攻击。
"""

import logging
from typing import Optional

from fastapi import Request, Response

from src.config.settings import NODE_ENV

logger = logging.getLogger(__name__)

# Cookie 名称
REFRESH_TOKEN_COOKIE = "refresh_token"
SESSION_FLAG_COOKIE = "__pixel_session"
ACCESS_TOKEN_COOKIE = "__pixel_access"

# Cookie 路径
_REFRESH_COOKIE_PATH = "/api/v1/auth"
_SESSION_COOKIE_PATH = "/"
_ACCESS_COOKIE_PATH = "/"

# 是否为生产环境（决定是否设置 Secure 标志）
_IS_SECURE = NODE_ENV == "production"


def set_auth_cookies(
    response: Response,
    refresh_token: str,
    access_token: str,
    access_max_age: int,
    refresh_max_age: int,
) -> None:
    """设置认证相关的 cookie。

    设置三个 cookie：
    - refresh_token: HttpOnly, 仅发送到认证端点，防止 XSS 窃取
    - __pixel_session: 非 HttpOnly 的会话标志，用于 Next.js 中间件快速判断登录状态
    - __pixel_access: 非 HttpOnly 的 access token，用于 Next.js 中间件做 JWT 验证

    Args:
        response: FastAPI Response 对象
        refresh_token: JWT refresh token
        access_token: JWT access token
        access_max_age: access token cookie 的最大存活时间（秒）
        refresh_max_age: refresh token cookie 的最大存活时间（秒）
    """
    # Refresh token: HttpOnly, 仅在认证端点发送
    response.set_cookie(
        key=REFRESH_TOKEN_COOKIE,
        value=refresh_token,
        max_age=refresh_max_age,
        path=_REFRESH_COOKIE_PATH,
        httponly=True,
        secure=_IS_SECURE,
        samesite="lax",
    )

    # Session flag: 非 HttpOnly, 用于 Next.js 中间件快速判断
    response.set_cookie(
        key=SESSION_FLAG_COOKIE,
        value="active",
        max_age=refresh_max_age,
        path=_SESSION_COOKIE_PATH,
        httponly=False,
        secure=_IS_SECURE,
        samesite="lax",
    )

    # Access token: 非 HttpOnly, 用于 Next.js 中间件 JWT 验证
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE,
        value=access_token,
        max_age=access_max_age,
        path=_ACCESS_COOKIE_PATH,
        httponly=False,
        secure=_IS_SECURE,
        samesite="lax",
    )


def clear_auth_cookies(response: Response) -> None:
    """清除所有认证相关的 cookie。

    Args:
        response: FastAPI Response 对象
    """
    response.delete_cookie(
        key=REFRESH_TOKEN_COOKIE,
        path=_REFRESH_COOKIE_PATH,
        httponly=True,
        secure=_IS_SECURE,
        samesite="lax",
    )
    response.delete_cookie(
        key=SESSION_FLAG_COOKIE,
        path=_SESSION_COOKIE_PATH,
        httponly=False,
        secure=_IS_SECURE,
        samesite="lax",
    )
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE,
        path=_ACCESS_COOKIE_PATH,
        httponly=False,
        secure=_IS_SECURE,
        samesite="lax",
    )


def get_refresh_token_from_request(request: Request) -> Optional[str]:
    """从请求的 cookie 中提取 refresh token。

    Args:
        request: FastAPI Request 对象

    Returns:
        refresh token 字符串，如果不存在则返回 None
    """
    return request.cookies.get(REFRESH_TOKEN_COOKIE)
