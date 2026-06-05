/**
 * StorageProvider — every concrete backend (local / OSS / S3 / MinIO)
 * implements this. `save` returns a publicly-reachable URL.
 */
export interface StorageProvider {
  readonly name: string;
  save(path: string, data: Buffer, contentType?: string): Promise<string>;
  delete(path: string): Promise<boolean>;
  exists(path: string): Promise<boolean>;
  /** Synchronously produces a URL. For OSS this signs on demand. */
  getUrl(path: string): string;
}
