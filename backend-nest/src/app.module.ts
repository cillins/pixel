import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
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

@Module({
  imports: [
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
  ],
})
export class AppModule {}
