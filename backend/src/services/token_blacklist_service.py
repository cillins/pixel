"""
Token 黑名单服务

提供 Token 撤销（黑名单）功能，用于：
- 用户登出时使当前 Token 失效
- 密码重置后使该用户所有 Token 失效
- 管理员强制撤销用户 Token

支持 Redis（生产环境）和内存存储（开发环境）。
"""

import asyncio
import logging
import threading
from datetime import datetime, timezone
from typing import Dict, Optional

from src.auth.jwt import ACCESS_TOKEN_EXPIRE_MINUTES, REFRESH_TOKEN_EXPIRE_DAYS, decode_token_unsafe, get_token_expiry
from src.config.settings import REDIS_ENABLED, REDIS_URL

logger = logging.getLogger(__name__)

# Maximum number of entries in the in-memory token blacklist before purging
_MAX_BLACKLIST_SIZE = 10000
# Fraction of oldest entries to purge when max size is exceeded
_PURGE_FRACTION = 0.2


class TokenBlacklistService:
    """Token 黑名单服务"""

    def __init__(self):
        # {jti: expiry_timestamp} - tracks blacklisted tokens with their expiry time
        self._token_blacklist: Dict[str, float] = {}
        # {user_id: revoked_at_timestamp}
        self._user_revoked_tokens: Dict[str, float] = {}
        # asyncio lock protects in-memory data structures in async methods
        self._lock = asyncio.Lock()

    def _get_redis_client(self):
        """获取 Redis 客户端"""
        if REDIS_ENABLED:
            try:
                import redis.asyncio as aioredis

                return aioredis.from_url(REDIS_URL, encoding="utf-8", decode_responses=True)
            except Exception as e:
                logger.warning(f"Redis connection failed: {e}")
        return None

    def _get_token_jti(self, token: str) -> Optional[str]:
        """从 token 中提取 jti (JWT ID)"""
        payload = decode_token_unsafe(token)
        if payload:
            return payload.get("jti")
        return None

    def _get_token_user_id(self, token: str) -> Optional[str]:
        """从 token 中提取用户 ID"""
        payload = decode_token_unsafe(token)
        if payload:
            return payload.get("sub")
        return None

    def _get_token_expiry_seconds(self, token: str) -> int:
        """计算 token 剩余有效时间（秒）"""
        expiry = get_token_expiry(token)
        if expiry:
            now = datetime.now(timezone.utc)
            if expiry > now:
                return int((expiry - now).total_seconds())
        # 默认返回配置的过期时间
        return ACCESS_TOKEN_EXPIRE_MINUTES * 60

    async def revoke_token(self, token: str, reason: str = "logout") -> bool:
        """
        撤销单个 Token（加入黑名单）

        Args:
            token: JWT token
            reason: 撤销原因（logout, password_reset, admin_revoke）

        Returns:
            是否成功撤销
        """
        jti = self._get_token_jti(token)
        if not jti:
            logger.warning("Cannot revoke token: jti not found")
            return False

        expiry_seconds = self._get_token_expiry_seconds(token)

        # 尝试使用 Redis
        redis_client = self._get_redis_client()
        if redis_client:
            try:
                key = f"token_blacklist:{jti}"
                await redis_client.setex(key, expiry_seconds, reason)
                await redis_client.close()
                logger.debug(f"Token revoked in Redis: {jti}")
                return True
            except Exception as e:
                logger.warning(f"Redis revoke failed, using memory: {e}")

        # 内存存储回退 - store jti with its absolute expiry timestamp
        now = datetime.now(timezone.utc).timestamp()
        expiry_timestamp = now + expiry_seconds

        async with self._lock:
            self._token_blacklist[jti] = expiry_timestamp

            # Enforce max size: purge oldest entries if blacklist is too large
            if len(self._token_blacklist) > _MAX_BLACKLIST_SIZE:
                self._purge_oldest_entries()

        logger.debug(f"Token revoked in memory: {jti}")
        return True

    async def revoke_all_user_tokens(self, user_id: str, reason: str = "password_reset") -> bool:
        """
        撤销用户的所有 Token

        通过记录用户级别撤销时间戳实现。
        签发时间早于该时间戳的 Token 都将被视为无效。

        Args:
            user_id: 用户 ID
            reason: 撤销原因

        Returns:
            是否成功撤销
        """
        revoked_at = datetime.now(timezone.utc).timestamp()

        # 尝试使用 Redis
        redis_client = self._get_redis_client()
        if redis_client:
            try:
                key = f"user_revoked:{user_id}"
                # 存储用户撤销时间戳，有效期与 refresh token 一致
                await redis_client.setex(key, REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600, str(revoked_at))
                await redis_client.close()
                logger.info(f"All tokens revoked for user {user_id} in Redis")
                return True
            except Exception as e:
                logger.warning(f"Redis user revoke failed, using memory: {e}")

        # 内存存储回退
        async with self._lock:
            self._user_revoked_tokens[user_id] = revoked_at
        logger.info(f"All tokens revoked for user {user_id} in memory")
        return True

    async def is_token_revoked(self, token: str) -> bool:
        """
        检查 Token 是否已被撤销

        Args:
            token: JWT token

        Returns:
            是否已被撤销
        """
        jti = self._get_token_jti(token)
        user_id = self._get_token_user_id(token)

        if not jti or not user_id:
            return True  # 无效 token 视为已撤销

        # 尝试使用 Redis
        redis_client = self._get_redis_client()
        if redis_client:
            try:
                # 检查是否在黑名单中
                key = f"token_blacklist:{jti}"
                is_blacklisted = await redis_client.exists(key)

                if is_blacklisted:
                    await redis_client.close()
                    return True

                # 检查用户是否已撤销所有 token
                user_revoked_key = f"user_revoked:{user_id}"
                revoked_at_str = await redis_client.get(user_revoked_key)
                await redis_client.close()

                if revoked_at_str:
                    revoked_at = float(revoked_at_str)
                    # 获取 token 签发时间
                    payload = decode_token_unsafe(token)
                    if payload:
                        iat = payload.get("iat", 0)
                        if iat < revoked_at:
                            return True

                return False

            except Exception as e:
                logger.warning(f"Redis check failed, using memory: {e}")

        # 内存存储回退
        now = datetime.now(timezone.utc).timestamp()

        async with self._lock:
            if jti in self._token_blacklist:
                expiry_ts = self._token_blacklist[jti]
                if expiry_ts > now:
                    # Token is blacklisted and has not yet expired
                    return True
                else:
                    # Token has expired naturally - remove from blacklist
                    del self._token_blacklist[jti]

            if user_id in self._user_revoked_tokens:
                revoked_at = self._user_revoked_tokens[user_id]
                payload = decode_token_unsafe(token)
                if payload:
                    iat = payload.get("iat", 0)
                    if iat < revoked_at:
                        return True

        return False

    async def cleanup_expired_tokens(self) -> int:
        """
        清理过期的黑名单记录（仅内存模式需要）

        Returns:
            清理的记录数量
        """
        if REDIS_ENABLED:
            # Redis 自动过期，无需清理
            return 0

        # 内存模式：清理已过期的记录
        cleaned = 0
        now = datetime.now(timezone.utc).timestamp()

        async with self._lock:
            # 清理已过期的 token 黑名单条目
            expired_jtis = [
                jti for jti, expiry_ts in self._token_blacklist.items() if expiry_ts <= now
            ]
            for jti in expired_jtis:
                del self._token_blacklist[jti]
                cleaned += 1

            # 清理用户撤销记录（超过 refresh token 有效期）
            max_age = REFRESH_TOKEN_EXPIRE_DAYS * 24 * 3600
            expired_users = [
                user_id
                for user_id, revoked_at in self._user_revoked_tokens.items()
                if now - revoked_at > max_age
            ]
            for user_id in expired_users:
                del self._user_revoked_tokens[user_id]
                cleaned += 1

            # Enforce max size: purge oldest entries if blacklist is still too large
            if len(self._token_blacklist) > _MAX_BLACKLIST_SIZE:
                self._purge_oldest_entries()

        if cleaned > 0:
            logger.info(f"Cleaned {cleaned} expired blacklist/revocation records")

        return cleaned

    def _purge_oldest_entries(self) -> None:
        """
        Purge the oldest entries from _token_blacklist when it exceeds max size.

        Removes the oldest _PURGE_FRACTION (20%) of entries by expiry timestamp.
        Must be called while holding self._lock.
        """
        purge_count = int(len(self._token_blacklist) * _PURGE_FRACTION)
        if purge_count == 0:
            return
        # Sort by expiry timestamp ascending (oldest/soonest-to-expire first)
        oldest_jtis = sorted(self._token_blacklist, key=self._token_blacklist.get)[:purge_count]
        for jti in oldest_jtis:
            del self._token_blacklist[jti]
        logger.info(f"Purged {len(oldest_jtis)} oldest entries from token blacklist (size limit)")

    async def get_revocation_info(self, token: str) -> Optional[dict]:
        """
        获取 Token 撤销信息

        Args:
            token: JWT token

        Returns:
            撤销信息或 None
        """
        jti = self._get_token_jti(token)
        if not jti:
            return None

        # 尝试使用 Redis
        redis_client = self._get_redis_client()
        if redis_client:
            try:
                key = f"token_blacklist:{jti}"
                reason = await redis_client.get(key)
                await redis_client.close()

                if reason:
                    return {"revoked": True, "reason": reason, "jti": jti}
            except Exception as e:
                logger.warning(f"Redis check revocation info failed for jti={jti}: {e}")

        # 检查内存存储
        async with self._lock:
            if jti in self._token_blacklist:
                return {"revoked": True, "reason": "unknown", "jti": jti}

        return None


# Thread-safe singleton factory
# 线程安全单例工厂：使用双重检查锁定确保并发安全
_instance: Optional[TokenBlacklistService] = None
_instance_lock = threading.Lock()


def get_token_blacklist_service() -> TokenBlacklistService:
    """
    获取 TokenBlacklistService 单例（线程安全）

    Uses double-checked locking to ensure only one instance is created
    even under concurrent access from multiple threads.
    """
    global _instance
    if _instance is None:
        with _instance_lock:
            if _instance is None:
                _instance = TokenBlacklistService()
    return _instance
