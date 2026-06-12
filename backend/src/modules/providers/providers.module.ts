import { Global, Logger, Module, OnModuleInit } from '@nestjs/common';
import { DiscoveryModule, DiscoveryService, Reflector } from '@nestjs/core';
import { AI_PROVIDER_KEY } from './ai-provider.decorator';
import { ProviderRegistry } from './registry';
import { ProviderExecutor } from './executor';
import { Provider } from './types';
import { DashScopeHttp } from './dashscope/dashscope.http';
import { DashscopeImageService } from './dashscope/dashscope.image';
import { DashscopeVideoService } from './dashscope/dashscope.video';
import { DashscopeHappyHorseVideoService } from './dashscope/dashscope.happyhorse';
import { DashscopeAudioService } from './dashscope/dashscope.audio';
import { KlingHttp } from './kling/kling.http';
import { KlingVideoService } from './kling/kling.video';
import { MiniMaxHttp } from './minimax/minimax.http';
import { MiniMaxVideoService } from './minimax/minimax.video';
import { MiniMaxAudioService } from './minimax/minimax.audio';
import { MiniMaxImageService } from './minimax/minimax.image';
import { MiniMaxMusicService } from './minimax/minimax.music';
import { VolcengineHttp } from './volcengine/volcengine.http';
import { VolcengineImageService } from './volcengine/volcengine.image';
import { VolcengineVideoService } from './volcengine/volcengine.video';
import { OpenAIHttp } from './openai/openai.http';
import { OpenAIImageService } from './openai/openai.image';
import { OpenAIAudioService } from './openai/openai.audio';
import { ModelScopeHttp } from './modelscope/modelscope.http';
import { ModelScopeImageService } from './modelscope/modelscope.image';
import { ModelScopeVideoService } from './modelscope/modelscope.video';
import { MidjourneyImageService } from './midjourney/midjourney.image';
import { UserApiKeysModule } from '../user-api-keys/user-api-keys.module';
import { ConfigModule } from '../config/config.module';

/**
 * Auto-discovery provider module. Any `@Injectable()` service decorated
 * with `@AiProvider()` is automatically registered in the
 * `ProviderRegistry` at startup — no manual `this.registry.register()`
 * calls needed.
 *
 * To add a new provider:
 *   1. Create the service class with `@Injectable()` + `@AiProvider()`.
 *   2. Add it to the `providers` array below.
 *   3. Add its id to the `ProviderId` union in `./types.ts`.
 *
 * Marked `@Global` so the executor (and other consumers) can inject the
 * registry without each consumer module re-importing ProvidersModule.
 */
@Global()
@Module({
  imports: [
    DiscoveryModule,
    UserApiKeysModule,
    ConfigModule,
  ],
  providers: [
    ProviderRegistry,
    ProviderExecutor,
    // DashScope
    DashScopeHttp,
    DashscopeImageService,
    DashscopeVideoService,
    DashscopeHappyHorseVideoService,
    DashscopeAudioService,
    // Kling
    KlingHttp,
    KlingVideoService,
    // MiniMax
    MiniMaxHttp,
    MiniMaxVideoService,
    MiniMaxAudioService,
    MiniMaxImageService,
    MiniMaxMusicService,
    // VolcEngine
    VolcengineHttp,
    VolcengineImageService,
    VolcengineVideoService,
    // OpenAI
    OpenAIHttp,
    OpenAIImageService,
    OpenAIAudioService,
    // ModelScope
    ModelScopeHttp,
    ModelScopeImageService,
    ModelScopeVideoService,
    // Midjourney
    MidjourneyImageService,
  ],
  exports: [ProviderRegistry, ProviderExecutor],
})
export class ProvidersModule implements OnModuleInit {
  private readonly logger = new Logger(ProvidersModule.name);

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly reflector: Reflector,
    private readonly registry: ProviderRegistry,
  ) {}

  onModuleInit(): void {
    const providers = this.discovery
      .getProviders()
      .filter(
        (wrapper) =>
          wrapper.metatype &&
          this.reflector.get<boolean>(AI_PROVIDER_KEY, wrapper.metatype as Function),
      )
      .map((wrapper) => wrapper.instance as Provider);

    for (const provider of providers) {
      this.registry.register(provider);
      this.logger.log(`Registered AI provider: ${provider.id}`);
    }

    this.logger.log(`${providers.length} AI provider(s) auto-discovered`);
  }
}
