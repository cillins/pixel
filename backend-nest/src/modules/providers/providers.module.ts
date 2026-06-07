import { Global, Module, OnApplicationBootstrap } from '@nestjs/common';
import { ProviderRegistry } from './registry';
import { ProviderExecutor } from './executor';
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

/**
 * Registers every provider in the system. To add a new provider:
 *   1. Build the service class implementing `Provider`.
 *   2. Add it to `providers` here AND to the constructor of this module.
 *   3. Call `this.registry.register(...)` in `onApplicationBootstrap`.
 *   4. Add its id to the `ProviderId` union in `./types.ts`.
 *
 * Marked `@Global` so the executor (and other consumers) can inject the
 * registry without each consumer module re-importing ProvidersModule.
 */
@Global()
@Module({
  // `UserApiKeysModule` is imported (not @Global'd from here) so the
  // provider HTTP classes can inject `UserApiKeysService` for BYOK.
  imports: [UserApiKeysModule],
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
export class ProvidersModule implements OnApplicationBootstrap {
  constructor(
    private readonly registry: ProviderRegistry,
    // DashScope
    private readonly dashscopeImage: DashscopeImageService,
    private readonly dashscopeVideo: DashscopeVideoService,
    private readonly dashscopeHappyHorse: DashscopeHappyHorseVideoService,
    private readonly dashscopeAudio: DashscopeAudioService,
    // Kling
    private readonly klingVideo: KlingVideoService,
    // MiniMax
    private readonly minimaxVideo: MiniMaxVideoService,
    private readonly minimaxAudio: MiniMaxAudioService,
    private readonly minimaxImage: MiniMaxImageService,
    private readonly minimaxMusic: MiniMaxMusicService,
    // VolcEngine
    private readonly volcengineImage: VolcengineImageService,
    private readonly volcengineVideo: VolcengineVideoService,
    // OpenAI
    private readonly openaiImage: OpenAIImageService,
    private readonly openaiAudio: OpenAIAudioService,
    // ModelScope
    private readonly modelscopeImage: ModelScopeImageService,
    private readonly modelscopeVideo: ModelScopeVideoService,
    // Midjourney
    private readonly midjourneyImage: MidjourneyImageService,
  ) {}

  onApplicationBootstrap(): void {
    // DashScope — image first, then video, then happyhorse, then audio
    this.registry.register(this.dashscopeImage);
    this.registry.register(this.dashscopeVideo);
    this.registry.register(this.dashscopeHappyHorse);
    this.registry.register(this.dashscopeAudio);
    // Kling
    this.registry.register(this.klingVideo);
    // MiniMax
    this.registry.register(this.minimaxVideo);
    this.registry.register(this.minimaxAudio);
    this.registry.register(this.minimaxImage);
    this.registry.register(this.minimaxMusic);
    // VolcEngine
    this.registry.register(this.volcengineImage);
    this.registry.register(this.volcengineVideo);
    // OpenAI
    this.registry.register(this.openaiImage);
    this.registry.register(this.openaiAudio);
    // ModelScope
    this.registry.register(this.modelscopeImage);
    this.registry.register(this.modelscopeVideo);
    // Midjourney
    this.registry.register(this.midjourneyImage);
  }
}
