/**
 * Injection tokens and default configuration for the cache layer.
 *
 * Mirrors Python `cache_service.py` constants:
 *   - DEFAULT_TTL          → Python `DEFAULT_TTL = 3600`
 *   - NULL_TTL             → Python `NULL_CACHE_TTL = 60`
 *   - KEY_PREFIX           → Python `CACHE_KEY_PREFIX`
 *   - NULL_SENTINEL        → Python `NULL_SENTINEL = "__NULL__"`
 */

/** DI token for the CacheService instance */
export const CACHE_SERVICE = Symbol('CACHE_SERVICE');

/** DI token for cache module options */
export const CACHE_MODULE_OPTIONS = Symbol('CACHE_MODULE_OPTIONS');

/** Sentinel value stored in Redis to represent a cached `null` / miss */
export const NULL_SENTINEL = '__NULL__';

export interface CacheModuleOptions {
  /** Redis connection URL, e.g. `redis://localhost:6379` */
  redisUrl?: string;
  /** Global key prefix applied to every cache key */
  keyPrefix?: string;
  /** Default TTL in seconds when none is specified per-call */
  defaultTtl?: number;
  /** TTL for null-sentinel entries (prevents cache penetration) */
  nullTtl?: number;
  /** Set to `true` to skip Redis entirely (unit tests, offline dev) */
  forceMemory?: boolean;
}

export const DEFAULT_CACHE_OPTIONS: Required<CacheModuleOptions> = {
  redisUrl: 'redis://localhost:6379',
  keyPrefix: 'pixel:',
  defaultTtl: 3600,
  nullTtl: 60,
  forceMemory: false,
};
