import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { ApiKeyCipher } from '../../common/crypto/api-key-cipher';
import { UserApiKeysController } from './user-api-keys.controller';
import { UserApiKeysRepository } from './user-api-keys.repository';
import { UserApiKeysService } from './user-api-keys.service';

/**
 * BYOK module. Provides:
 *   - `UserApiKeysService` for HTTP routes (the controller) and for
 *     provider integration (KlingHttp / DashScopeHttp — wired in
 *     providers.module.ts).
 *   - `ApiKeyCipher` via factory so the encryption key comes from
 *     the centralised ConfigService. If the env var is missing the
 *     app fails to start, which is the right failure mode.
 *
 * Imports `AuthModule` so the controller's `JwtAuthGuard` / `RolesGuard`
 * (which depend on `JwtService` / `Reflector`) can be resolved.
 *
 * The module is not marked `@Global` — we want explicit imports from
 * both the controller and the providers module.
 */
@Module({
  imports: [AuthModule, ConfigModule],
  controllers: [UserApiKeysController],
  providers: [
    UserApiKeysService,
    UserApiKeysRepository,
    {
      provide: ApiKeyCipher,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) =>
        new ApiKeyCipher(cfg.get<string>('USER_API_KEY_ENC_KEY')),
    },
  ],
  exports: [UserApiKeysService, UserApiKeysRepository, ApiKeyCipher],
})
export class UserApiKeysModule {}
