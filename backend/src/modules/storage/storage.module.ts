import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { StorageService } from './storage.service';
import { StorageController } from './storage.controller';
import { StorageCleanupService } from './storage-cleanup.service';
import { LocalStorageProvider } from './providers/local-storage.provider';
import { OSSStorageProvider } from './providers/oss-storage.provider';
import { STORAGE_PROVIDER } from './storage.tokens';
import { StorageProvider } from './storage.types';

@Module({
  imports: [ConfigModule, ScheduleModule.forRoot()],
  controllers: [StorageController],
  providers: [
    {
      provide: STORAGE_PROVIDER,
      inject: [ConfigService],
      useFactory: (cfg: ConfigService): StorageProvider => {
        const type = (cfg.get<string>('STORAGE_TYPE', 'local')).toLowerCase();
        if (type === 'oss') {
          return new OSSStorageProvider();
        }
        const rootDir = cfg.get<string>('LOCAL_STORAGE_DIR', './uploads');
        const urlPrefix = cfg.get<string>('LOCAL_STORAGE_URL_PREFIX', '/files');
        return new LocalStorageProvider({ rootDir, urlPrefix });
      },
    },
    StorageService,
    StorageCleanupService,
  ],
  exports: [StorageService, StorageCleanupService],
})
export class StorageModule {}
