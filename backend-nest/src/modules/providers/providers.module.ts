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
    DashScopeHttp,
    DashscopeImageService,
    DashscopeVideoService,
    DashscopeHappyHorseVideoService,
    DashscopeAudioService,
    KlingHttp,
    KlingVideoService,
  ],
  exports: [ProviderRegistry, ProviderExecutor],
})
export class ProvidersModule implements OnApplicationBootstrap {
  constructor(
    private readonly registry: ProviderRegistry,
    private readonly dashscopeImage: DashscopeImageService,
    private readonly dashscopeVideo: DashscopeVideoService,
    private readonly dashscopeHappyHorse: DashscopeHappyHorseVideoService,
    private readonly dashscopeAudio: DashscopeAudioService,
    private readonly klingHttp: KlingHttp,
    private readonly klingVideo: KlingVideoService,
  ) {}

  onApplicationBootstrap(): void {
    // Multiple services may share the same `id` ('dashscope') — the
    // registry's lookup walks them in registration order and uses
    // `supports()` to pick the right one. Registering image first
    // matches qwen-image / z-image / wan2.5 image prefixes; the WanVideo
    // service only claims explicit `wan2.*-video` names so there is no
    // overlap.
    this.registry.register(this.dashscopeImage);
    this.registry.register(this.dashscopeVideo);
    this.registry.register(this.dashscopeHappyHorse);
    this.registry.register(this.dashscopeAudio);
    this.registry.register(this.klingVideo);
  }
}
