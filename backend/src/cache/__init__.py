"""
缓存模块

提供多级缓存支持：
- Redis 缓存
- 内存缓存（开发环境）
- 缓存装饰器
"""

from src.cache.redis_cache import RedisCache, cache_result, cache_with_ttl

__all__ = [
    "RedisCache",
    "cache_result",
    "cache_with_ttl",
]
