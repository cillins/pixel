import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PerformanceMiddleware } from './common/middlewares/performance.middleware';
import { AppConfig } from './common/config/app-config.service';
import { PrismaModule } from './common/prisma/prisma.module';
import { AppCacheModule, CacheInterceptor } from './common/cache';
import { HealthModule } from './modules/health/health.module';
import { ObservabilityModule } from './observability/observability.module';
import { ProjectsModule } from './modules/projects/projects.module';
import { EpisodesModule } from './modules/episodes/episodes.module';
import { StoryboardsModule } from './modules/storyboards/storyboards.module';
import { CanvasesModule } from './modules/canvases/canvases.module';
import { CanvasMetadataModule } from './modules/canvas-metadata/canvas-metadata.module';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './modules/auth/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { AdminModule } from './modules/admin/admin.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { StorageModule } from './modules/storage/storage.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { UserApiKeysModule } from './modules/user-api-keys/user-api-keys.module';
import { ConfigModule as AppConfigModule } from './modules/config/config.module';
import { GenerationsModule } from './modules/generations/generations.module';
import { PromptTemplatesModule } from './modules/prompt-templates/prompt-templates.module';

@Module({
  imports: [
    // ── Environment configuration (loaded FIRST, global) ──────────────
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    // ── Rate limiting ──────────────────────────────────────────────────
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => [{
        ttl: (cfg.get<number>('RATE_LIMIT_TTL', 60)) * 1000,
        limit: cfg.get<number>('RATE_LIMIT_MAX', 100),
      }],
    }),
    PrismaModule,
    AppCacheModule.register(),
    ObservabilityModule,
    HealthModule,
    ProjectsModule,
    EpisodesModule,
    StoryboardsModule,
    CanvasesModule,
    CanvasMetadataModule,
    AuthModule,
    AdminModule,
    StorageModule,
    ProvidersModule,
    UserApiKeysModule,
    AppConfigModule,
    GenerationsModule,
    TasksModule,
    PromptTemplatesModule,
  ],
  providers: [
    AppConfig,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: CacheInterceptor },
  ],
  exports: [AppConfig],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Apply performance middleware to all routes
    consumer.apply(PerformanceMiddleware).forRoutes('*');
  }
}
