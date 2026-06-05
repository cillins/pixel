import { Module } from '@nestjs/common';
import { StorageService } from './storage.service';
import { LocalStorageProvider } from './providers/local-storage.provider';
import { OSSStorageProvider } from './providers/oss-storage.provider';
import { STORAGE_PROVIDER } from './storage.tokens';
import { StorageProvider } from './storage.types';

function pickStorageProvider(): StorageProvider {
  const type = (process.env.STORAGE_TYPE ?? 'local').toLowerCase();
  if (type === 'oss') {
    // Aliased to keep the type field user-friendly; resolves lazily so the
    // env check happens on first use.
    return new OSSStorageProvider();
  }
  const rootDir = process.env.LOCAL_STORAGE_DIR ?? './uploads';
  const urlPrefix = process.env.LOCAL_STORAGE_URL_PREFIX ?? '/files';
  return new LocalStorageProvider({ rootDir, urlPrefix });
}

@Module({
  providers: [
    {
      provide: STORAGE_PROVIDER,
      useFactory: pickStorageProvider,
    },
    StorageService,
  ],
  exports: [StorageService],
})
export class StorageModule {}
