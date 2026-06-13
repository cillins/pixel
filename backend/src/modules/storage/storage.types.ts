/**
 * SaveResult — returned by StorageProvider.save() with file metadata
 */
export interface SaveResult {
  url: string;
  storageKey: string;
  sizeBytes: number;
  contentHash: string;
}

/**
 * StorageProvider — every concrete backend (local / OSS / S3 / MinIO)
 * implements this. `save` returns a SaveResult with URL and metadata.
 */
export interface StorageProvider {
  readonly name: string;
  save(path: string, data: Buffer, contentType?: string): Promise<SaveResult>;
  delete(path: string): Promise<boolean>;
  exists(path: string): Promise<boolean>;
  /** Synchronously produces a URL. For OSS this signs on demand. */
  getUrl(path: string): string;
}
