import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { PerformanceMiddleware } from './common/middlewares/performance.middleware';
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
import { ConfigModule } from './modules/config/config.module';
import { GenerationsModule } from './modules/generations/generations.module';
import { PromptTemplatesModule } from './modules/prompt-templates/prompt-templates.module';

/**
 * Rate-limit configuration. Defaults to 100 requests per 60 seconds.
 * Override via RATE_LIMIT_TTL and RATE_LIMIT_MAX env vars.
 * When RATE_LIMIT_ENABLED=false (default), the throttler still registers
 * but the guard is only active if Redis is available.
 */
const rateLimitTtl = Number(process.env.RATE_LIMIT_TTL ?? 60);
const rateLimitMax = Number(process.env.RATE_LIMIT_MAX ?? 100);

@Module({
  imports: [
    ThrottlerModule.forRoot([{
      ttl: rateLimitTtl * 1000,
      limit: rateLimitMax,
    }]),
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
    ConfigModule,
    GenerationsModule,
    TasksModule,
    PromptTemplatesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Apply performance middleware to all routes
    consumer.apply(PerformanceMiddleware).forRoutes('*');
  }
}
