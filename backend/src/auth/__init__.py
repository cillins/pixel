"""
认证授权模块

提供 JWT Token 认证、OAuth2 集成和 HTTP 轮询状态查询。
"""

from src.auth.cookie_utils import clear_auth_cookies, get_refresh_token_from_request, set_auth_cookies
from src.auth.dependencies import (
    get_current_active_user,
    get_current_user,
    require_permissions,
)
from src.auth.jwt import (
    TokenPair,
    TokenPayload,
    create_access_token,
    create_refresh_token,
    verify_refresh_token,
    verify_token,
)
from src.auth.middleware import AuthMiddleware
from src.auth.models import RefreshTokenRequest, TokenData, UserAuth

__all__ = [
    # JWT
    "create_access_token",
    "create_refresh_token",
    "verify_token",
    "verify_refresh_token",
    "TokenPayload",
    "TokenPair",
    # Dependencies
    "get_current_user",
    "get_current_active_user",
    "require_permissions",
    # Middleware
    "AuthMiddleware",
    # Cookie utilities
    "set_auth_cookies",
    "clear_auth_cookies",
    "get_refresh_token_from_request",
    # Models
    "UserAuth",
    "TokenData",
    "RefreshTokenRequest",
]
