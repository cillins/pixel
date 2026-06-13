import { createHash } from 'crypto';
import { StorageProvider, SaveResult } from '../storage.types';
import { OSSClient } from '../oss.client';

const SIGNED_URL_TTL_SECONDS = 3600;

/**
 * OSSStorageProvider — wraps Alibaba OSS. `save` uploads bytes, `getUrl`
 * returns a signed URL valid for 1h.
 *
 * We do not delete via `bucket.batch_delete_objects` + prefix enumeration
 * (Python's approach) because most production buckets don't allow listing
 * arbitrary prefixes. Single-key delete is enough for our use case where
 * paths are deterministic per task.
 */
export class OSSStorageProvider implements StorageProvider {
  readonly name = 'oss';

  async save(
    path: string,
    data: Buffer,
    contentType?: string,
  ): Promise<SaveResult> {
    const bucket = OSSClient.requireBucket();
    const key = path.startsWith('/') ? path.slice(1) : path;
    await bucket.put(key, data, {
      headers: contentType ? { 'Content-Type': contentType } : undefined,
    });

    // Calculate content hash
    const contentHash = createHash('sha256').update(data).digest('hex');

    return {
      url: this.getUrl(path),
      storageKey: key,
      sizeBytes: data.length,
      contentHash,
    };
  }

  async delete(path: string): Promise<boolean> {
    const bucket = OSSClient.requireBucket();
    const key = path.startsWith('/') ? path.slice(1) : path;
    try {
      await bucket.delete(key);
      return true;
    } catch {
      return false;
    }
  }

  async exists(path: string): Promise<boolean> {
    const bucket = OSSClient.getBucket();
    if (!bucket) return false;
    const key = path.startsWith('/') ? path.slice(1) : path;
    try {
      await bucket.head(key);
      return true;
    } catch {
      return false;
    }
  }

  getUrl(path: string): string {
    const bucket = OSSClient.getBucket();
    const key = path.startsWith('/') ? path.slice(1) : path;
    if (!bucket) {
      // Return the OSS-style public URL form (assumes public-read bucket).
      // In practice, callers should not invoke getUrl when the bucket is
      // unconfigured — `requireBucket` would have thrown first.
      const endpoint =
        process.env.OSS_ENDPOINT || `https://${process.env.OSS_REGION}.aliyuncs.com`;
      return `${endpoint}/${process.env.OSS_BUCKET}/${key}`;
    }
    // `signatureUrl` accepts either seconds or a Date. Default 1h is plenty
    // for browser fetches and keeps a tight blast radius if leaked.
    return bucket.signatureUrl(key, { expires: SIGNED_URL_TTL_SECONDS });
  }
}
