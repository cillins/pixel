import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import IORedis, { Redis } from 'ioredis';
import {
  CACHE_MODULE_OPTIONS,
  CacheModuleOptions,
  DEFAULT_CACHE_OPTIONS,
  NULL_SENTINEL,
} from './cache.constants';

/**
 * In-memory fallback entry used when Redis is unavailable.
 */
interface MemEntry {
  value: string;
  /** absolute expiry in ms (Date.now()-based) */
  expiresAt: number;
}

/**
 * Cache hit / miss statistics — mirrors Python `CacheStats`.
 */
export interface CacheStats {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  evictions: number;
  hitRate: number;
}

/**
 * Generic Redis-backed cache service with in-memory fallback.
 *
 * Key features (aligned with Python `cache_service.py`):
 *  - get / set / del with configurable TTL
 *  - null-sentinel caching (prevents cache penetration)
 *  - pattern-based invalidation (`invalidatePattern("user:*")`)
 *  - hit/miss statistics
 *  - graceful degradation to in-memory Map when Redis is down
 *
 * All keys are automatically prefixed with the configured `keyPrefix`.
 */
@Injectable()
export class CacheService implements OnModuleDestroy {
  private readonly logger = new Logger(CacheService.name);
  private redis: Redis | null = null;
  private readonly memory = new Map<string, MemEntry>();

  // ── Stats ──────────────────────────────────────────────────────────
  private stats: CacheStats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    evictions: 0,
    hitRate: 0,
  };

  // ── Resolved options ───────────────────────────────────────────────
  private readonly keyPrefix: string;
  private readonly defaultTtl: number;
  private readonly nullTtl: number;
  private readonly forceMemory: boolean;

  constructor(
    @Inject(CACHE_MODULE_OPTIONS) private readonly opts: CacheModuleOptions,
  ) {
    const merged = { ...DEFAULT_CACHE_OPTIONS, ...opts };
    this.keyPrefix = merged.keyPrefix;
    this.defaultTtl = merged.defaultTtl;
    this.nullTtl = merged.nullTtl;
    this.forceMemory = merged.forceMemory;

    if (!this.forceMemory && merged.redisUrl) {
      try {
        this.redis = new IORedis(merged.redisUrl, {
          maxRetriesPerRequest: null,
          lazyConnect: true,
        });
        this.redis.on('error', (err: Error) =>
          this.logger.warn(`Redis error: ${err.message}`),
        );
        // Fire-and-forget connect — module stays usable even if connect fails.
        this.redis.connect().catch((err: Error) => {
          this.logger.warn(
            `Redis connect failed, falling back to memory: ${err.message}`,
          );
          this.redis = null;
        });
      } catch (err) {
        this.logger.warn(
          `Could not init Redis: ${(err as Error).message} — using memory fallback`,
        );
        this.redis = null;
      }
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.redis) {
      await this.redis.quit().catch(() => {});
      this.redis = null;
    }
  }

  // ── Core API ───────────────────────────────────────────────────────

  /**
   * Read a cached value. Returns `undefined` on miss.
   * Transparently unwraps null-sentinels → `null`.
   */
  async get<T = unknown>(key: string): Promise<T | null | undefined> {
    const raw = await this.rawGet(this.prefixed(key));
    if (raw === undefined) {
      this.stats.misses++;
      this.updateHitRate();
      return undefined;
    }
    this.stats.hits++;
    this.updateHitRate();
    if (raw === NULL_SENTINEL) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return raw as unknown as T;
    }
  }

  /**
   * Write a value with optional TTL (seconds). Stores `null` values as
   * sentinel to prevent cache penetration (Python `NULL_SENTINEL`).
   */
  async set<T>(key: string, value: T | null, ttl?: number): Promise<void> {
    const seconds = ttl ?? this.defaultTtl;
    const raw = value === null ? NULL_SENTINEL : JSON.stringify(value);
    const actualTtl = value === null ? Math.min(seconds, this.nullTtl) : seconds;
    await this.rawSet(this.prefixed(key), raw, actualTtl);
    this.stats.sets++;
  }

  /** Delete a single key. */
  async del(key: string): Promise<void> {
    await this.rawDel(this.prefixed(key));
    this.stats.deletes++;
  }

  /**
   * Delete all keys matching a glob pattern (e.g. `"user:42:*"`).
   * Uses SCAN to avoid blocking Redis on large keyspaces.
   */
  async invalidatePattern(pattern: string): Promise<number> {
    const full = this.prefixed(pattern);
    return this.scanDelete(full);
  }

  /**
   * Delete all keys sharing a prefix (e.g. `"user:42"` → `"user:42:*"`).
   */
  async invalidatePrefix(prefix: string): Promise<number> {
    return this.invalidatePattern(`${prefix}:*`);
  }

  /** Check if a key exists. */
  async has(key: string): Promise<boolean> {
    const raw = await this.rawGet(this.prefixed(key));
    return raw !== undefined;
  }

  /**
   * "get or set" — returns cached value or calls `factory()` to produce it,
   * caches the result, then returns it. Equivalent to Python `get_with_lock`
   * minus the distributed lock (which requires a separate Redis key).
   */
  async remember<T>(
    key: string,
    ttl: number,
    factory: () => Promise<T | null>,
  ): Promise<T | null> {
    const cached = await this.get<T>(key);
    if (cached !== undefined) return cached;
    const fresh = await factory();
    await this.set(key, fresh, ttl);
    return fresh;
  }

  /** Flush all keys under the current prefix. */
  async flush(): Promise<void> {
    await this.scanDelete(`${this.keyPrefix}*`);
    this.memory.clear();
  }

  /** Snapshot of current cache statistics. */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /** Reset statistics counters. */
  resetStats(): void {
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      evictions: 0,
      hitRate: 0,
    };
  }

  /** Whether the service is backed by Redis or in-memory only. */
  get isRedis(): boolean {
    return this.redis !== null;
  }

  // ── Internals ──────────────────────────────────────────────────────

  private prefixed(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? this.stats.hits / total : 0;
  }

  // ── Redis / memory primitives ──────────────────────────────────────

  private async rawGet(key: string): Promise<string | undefined> {
    if (this.redis) {
      try {
        const v = await this.redis.get(key);
        return v ?? undefined;
      } catch (err) {
        this.logger.warn(`Redis GET failed: ${(err as Error).message}`);
      }
    }
    // Memory fallback
    const entry = this.memory.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt < Date.now()) {
      this.memory.delete(key);
      this.stats.evictions++;
      return undefined;
    }
    return entry.value;
  }

  private async rawSet(key: string, value: string, ttlSeconds: number): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.setex(key, ttlSeconds, value);
        return;
      } catch (err) {
        this.logger.warn(`Redis SETEX failed: ${(err as Error).message}`);
      }
    }
    this.memory.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  private async rawDel(key: string): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.del(key);
        return;
      } catch (err) {
        this.logger.warn(`Redis DEL failed: ${(err as Error).message}`);
      }
    }
    this.memory.delete(key);
  }

  /**
   * SCAN-based key deletion — safe for large keyspaces.
   * Returns the number of keys deleted.
   */
  private async scanDelete(pattern: string): Promise<number> {
    let deleted = 0;
    if (this.redis) {
      try {
        const stream = this.redis.scanStream({ match: pattern, count: 200 });
        for await (const keys of stream) {
          if (keys.length > 0) {
            const pipeline = this.redis.pipeline();
            for (const k of keys) pipeline.del(k);
            await pipeline.exec();
            deleted += keys.length;
          }
        }
        return deleted;
      } catch (err) {
        this.logger.warn(`Redis SCAN failed: ${(err as Error).message}`);
      }
    }
    // Memory fallback: iterate keys
    for (const [k] of this.memory) {
      if (this.matchGlob(k, pattern)) {
        this.memory.delete(k);
        deleted++;
      }
    }
    return deleted;
  }

  /**
   * Minimal glob matcher for in-memory fallback.
   * Supports `*` and `?` wildcards.
   */
  private matchGlob(str: string, pattern: string): boolean {
    const re = new RegExp(
      '^' + pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$',
    );
    return re.test(str);
  }
}

