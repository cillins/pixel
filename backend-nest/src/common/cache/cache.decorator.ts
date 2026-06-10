import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key read by `CacheInterceptor` to decide caching behaviour.
 */
export const CACHE_META_KEY = 'CACHE_META';

export interface CacheMeta {
  /** Cache key or key-pattern. Supports `:param` placeholders from route params. */
  key: string;
  /** TTL in seconds. Overrides the global default. */
  ttl?: number;
  /** When `true`, the interceptor will skip caching for this handler. */
  skip?: boolean;
}

/**
 * Route-level decorator to enable automatic response caching.
 *
 * @example
 * ```ts
 * @Get(':id')
 * @Cached({ key: 'project::id', ttl: 300 })
 * async getProject(@Param('id') id: string) { ... }
 * ```
 *
 * The interceptor resolves `:param` placeholders against route params,
 * so `project:abc123` would be the final cache key in this example.
 */
export const Cached = (meta: CacheMeta) =>
  SetMetadata(CACHE_META_KEY, meta);

/**
 * Skip caching for a specific handler (useful when the global interceptor
 * is registered at controller level).
 */
export const SkipCache = () =>
  SetMetadata(CACHE_META_KEY, { key: '', skip: true } satisfies CacheMeta);
