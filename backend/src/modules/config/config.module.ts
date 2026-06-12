import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { ConfigController } from './config.controller';
import { ConfigAdminController } from './config-admin.controller';
import { StorageConfigController } from './storage-config.controller';
import { ModelConfigService } from './model-config.service';
import { UserConfigService } from './user-config.service';
import { StylesService } from './styles.service';

/**
 * Configuration / catalog / admin routes. Reads JSON config files
 * from `src/config/services/`, `src/config/styles.json`, and
 * `src/config/user_config.json`. Mirrors
 * `backend/src/api/config/__init__.py`.
 */
@Module({
  imports: [StorageModule],
  controllers: [ConfigController, ConfigAdminController, StorageConfigController],
  providers: [ModelConfigService, UserConfigService, StylesService],
  exports: [ModelConfigService],
})
export class ConfigModule {}
