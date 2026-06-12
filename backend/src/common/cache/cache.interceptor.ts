import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, of } from 'rxjs';
import { tap } from 'rxjs/operators';
import { CacheService } from './cache.service';
import { CACHE_META_KEY, CacheMeta } from './cache.decorator';

/**
 * Automatic response-caching interceptor.
 *
 * Reads `@Cached()` metadata from the handler:
 *  - If `skip` is true → pass through without caching
 *  - If a `key` is set → try cache first, store result on miss
 *  - If no metadata at all → pass through (opt-in caching)
 *
 * Supports `:param` placeholders in the key, resolved from route params.
 *
 * @example
 * ```ts
 * // Register globally in AppModule:
 * providers: [{ provide: APP_INTERCEPTOR, useClass: CacheInterceptor }]
 * ```
 */
@Injectable()
export class CacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CacheInterceptor.name);

  constructor(
    private readonly cache: CacheService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const meta = this.reflector.getAllAndOverride<CacheMeta | undefined>(
      CACHE_META_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No @Cached() decorator or explicit skip → pass through
    if (!meta || meta.skip) {
      return next.handle();
    }

    const resolvedKey = this.resolveKey(meta.key, context);
    if (!resolvedKey) {
      this.logger.warn(`Cache key resolved to empty for pattern: ${meta.key}`);
      return next.handle();
    }

    // Try cache
    const cached = await this.cache.get(resolvedKey);
    if (cached !== undefined) {
      return of(cached);
    }

    // Cache miss → execute handler and store result
    return next.handle().pipe(
      tap((data) => {
        // Only cache successful non-null responses
        if (data !== undefined) {
          this.cache.set(resolvedKey, data, meta.ttl).catch((err: Error) =>
            this.logger.warn(`Cache SET failed: ${err.message}`),
          );
        }
      }),
    );
  }

  /**
   * Resolve `:param` placeholders in the cache key pattern using
   * the request's route params.
   *
   * Example: `key = "project::id"` + params `{ id: "abc" }` → `"project:abc"`
   */
  private resolveKey(pattern: string, ctx: ExecutionContext): string {
    const req = ctx.switchToHttp().getRequest();
    const params: Record<string, string> = req.params ?? {};
    let key = pattern;
    for (const [k, v] of Object.entries(params)) {
      key = key.replace(`:${k}`, v);
    }
    return key;
  }
}
