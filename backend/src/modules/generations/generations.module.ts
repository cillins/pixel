import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConfigModule as AppConfigModule } from '../config/config.module';
import { TasksModule } from '../tasks/tasks.module';
import { UserApiKeysModule } from '../user-api-keys/user-api-keys.module';
import { LlmChatService } from './llm/llm-chat.service';
import { ScriptAnalysisPipeline } from './script/script-pipeline.service';
import { GenerationsController } from './generations.controller';
import { GenerationsService } from './generations.service';
import { ScriptController } from './script.controller';
import { ScriptService } from './script.service';
import { VideoExportService } from './export/video-export.service';

/**
 * The Generations module is the public "submit a job" surface.
 * It depends on:
 *   - `TasksModule` — for the row + BullMQ enqueue (the worker
 *     actually calls the provider, in `tasks.processor.ts`).
 *   - `ConfigModule` — for `ModelConfigService` (model catalog
 *     lookups, default model resolution).
 *   - `AuthModule` — for the `@CurrentUser()` decorator and JWT
 *     guards wired in `main.ts`.
 *   - `UserApiKeysModule` — BYOK support for LLM pipeline.
 */
@Module({
  imports: [AuthModule, TasksModule, AppConfigModule, UserApiKeysModule],
  controllers: [GenerationsController, ScriptController],
  providers: [
    GenerationsService,
    ScriptService,
    LlmChatService,
    ScriptAnalysisPipeline,
    VideoExportService,
  ],
  exports: [ScriptService, ScriptAnalysisPipeline, LlmChatService],
})
export class GenerationsModule {}
