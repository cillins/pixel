import { DynamicModule, Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';
import { CacheInterceptor } from './cache.interceptor';
import {
  CACHE_MODULE_OPTIONS,
  CacheModuleOptions,
  DEFAULT_CACHE_OPTIONS,
} from './cache.constants';

/**
 * Global cache module — provides `CacheService` and `CacheInterceptor`
 * application-wide without requiring explicit imports in every feature module.
 *
 * Usage:
 * ```ts
 * // AppModule
 * imports: [AppCacheModule.register()]
 *
 * // Or with custom options
 * imports: [AppCacheModule.register({ defaultTtl: 7200 })]
 * ```
 */
@Global()
@Module({})
export class AppCacheModule {
  /**
   * Register with async options (reads REDIS_URL from ConfigService).
   */
  static register(options?: CacheModuleOptions): DynamicModule {
    return {
      module: AppCacheModule,
      imports: [ConfigModule],
      providers: [
        {
          provide: CACHE_MODULE_OPTIONS,
          inject: [ConfigService],
          useFactory: (cfg: ConfigService): CacheModuleOptions => ({
            redisUrl: cfg.get<string>('REDIS_URL', DEFAULT_CACHE_OPTIONS.redisUrl),
            ...options,
          }),
        },
        CacheService,
        CacheInterceptor,
      ],
      exports: [CacheService, CacheInterceptor, CACHE_MODULE_OPTIONS],
    };
  }
}
