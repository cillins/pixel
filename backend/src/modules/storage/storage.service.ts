import { Inject, Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { StorageProvider, SaveResult } from './storage.types';
import { STORAGE_PROVIDER } from './storage.tokens';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @Inject(STORAGE_PROVIDER) private readonly provider: StorageProvider,
    private readonly prisma: PrismaService,
  ) {}

  get providerName(): string {
    return this.provider.name;
  }

  async save(
    path: string,
    data: Buffer,
    contentType?: string,
    originalName?: string,
  ): Promise<SaveResult> {
    const result = await this.provider.save(path, data, contentType);

    // Record file metadata in file_assets table
    try {
      await this.prisma.file_assets.create({
        data: {
          storage_key: result.storageKey,
          original_name: originalName ?? null,
          mime_type: contentType ?? null,
          size_bytes: BigInt(result.sizeBytes),
          content_hash: result.contentHash,
          storage_type: this.provider.name,
          ref_count: 1,
          created_at: Date.now() / 1000,
        },
      });
    } catch (err) {
      this.logger.warn(`Failed to record file metadata: ${(err as Error).message}`);
    }

    return result;
  }

  getUrl(path: string): string {
    return this.provider.getUrl(path);
  }

  async delete(path: string): Promise<boolean> {
    const success = await this.provider.delete(path);
    if (success) {
      // Mark file_assets as deleted
      try {
        await this.prisma.file_assets.updateMany({
          where: { storage_key: path, deleted_at: null },
          data: { deleted_at: Date.now() / 1000 },
        });
      } catch (err) {
        this.logger.warn(`Failed to update file_assets on delete: ${(err as Error).message}`);
      }
    }
    return success;
  }

  async exists(path: string): Promise<boolean> {
    return this.provider.exists(path);
  }

  /**
   * Download a remote URL (typically a 24h provider signed URL) and store
   * its bytes under our permanent storage. Returns the public URL on
   * success, or null on any failure (logged). Callers decide whether a
   * single-image failure is fatal for the whole task.
   */
  async saveFromUrl(
    url: string,
    key: string,
    contentType?: string,
  ): Promise<string | null> {
    if (!url) return null;
    // Already a local URL? Pass through.
    if (url.startsWith('/')) return url;
    try {
      const response = await axios.get<ArrayBuffer>(url, {
        responseType: 'arraybuffer',
        timeout: 60_000,
        // We don't care about redirects limit — providers are well-behaved.
        maxRedirects: 5,
      });
      if (response.status !== 200) {
        this.logger.warn(
          `saveFromUrl: non-200 from ${url} (status=${response.status})`,
        );
        return null;
      }
      const buffer = Buffer.from(response.data);
      const ct = contentType ?? (response.headers['content-type'] as string | undefined);
      const result = await this.save(key, buffer, ct);
      return result.url;
    } catch (err) {
      this.logger.warn(
        `saveFromUrl: failed to fetch ${url}: ${(err as Error).message}`,
      );
      return null;
    }
  }

  /**
   * Mirror of `POST /storage/sign-url` from the Python backend: download
   * a remote URL and re-host it under our own storage so the browser can
   * fetch it without CORS / hotlink issues. The result is a permanent
   * local URL on the local provider, or a freshly signed URL if the
   * provider is OSS and the URL is from our own bucket.
   */
  async proxyUrl(url: string): Promise<{ data: { url: string } }> {
    if (!url) return { data: { url } };
    if (url.startsWith('/')) return { data: { url } };

    // Check if this is an OSS URL from our bucket that needs re-signing
    const bucketName = process.env.OSS_BUCKET;
    const endpoint = process.env.OSS_ENDPOINT;
    if (bucketName && endpoint && url.includes(`${bucketName}.${endpoint.replace('https://', '')}`)) {
      // This is an OSS URL from our bucket - try to re-sign it
      try {
        // Extract the key from the URL (remove query params and base URL)
        const urlObj = new URL(url);
        const key = urlObj.pathname.startsWith('/') ? urlObj.pathname.slice(1) : urlObj.pathname;
        
        // Try to re-sign the URL
        const freshUrl = this.getUrl(key);
        this.logger.log(`Re-signed expired OSS URL for key: ${key}`);
        return { data: { url: freshUrl } };
      } catch (err) {
        this.logger.warn(`Failed to re-sign OSS URL: ${(err as Error).message}`);
        // Fall through to try downloading
      }
    }

    // Hash the URL into a stable key so the same image isn't re-fetched.
    const crypto = await import('crypto');
    const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
    const ext = guessExt(url);
    const key = `proxy/${hash}.${ext}`;
    const stored = await this.saveFromUrl(url, key);
    return { data: { url: stored ?? url } };
  }

  /**
   * Get real storage statistics from file_assets table
   */
  async getStats(): Promise<{
    totalFiles: number;
    totalSizeBytes: bigint;
    byType: Record<string, { count: number; size: bigint }>;
  }> {
    const [totalFiles, totalSizeAgg, byTypeRaw] = await Promise.all([
      this.prisma.file_assets.count({ where: { deleted_at: null } }),
      this.prisma.file_assets.aggregate({
        where: { deleted_at: null },
        _sum: { size_bytes: true },
      }),
      this.prisma.file_assets.groupBy({
        by: ['mime_type'],
        where: { deleted_at: null },
        _count: { id: true },
        _sum: { size_bytes: true },
      }),
    ]);

    const byType: Record<string, { count: number; size: bigint }> = {};
    for (const item of byTypeRaw) {
      const category = this.getMimeCategory(item.mime_type);
      if (!byType[category]) {
        byType[category] = { count: 0, size: BigInt(0) };
      }
      byType[category].count += item._count.id;
      byType[category].size += item._sum.size_bytes ?? BigInt(0);
    }

    return {
      totalFiles,
      totalSizeBytes: totalSizeAgg._sum.size_bytes ?? BigInt(0),
      byType,
    };
  }

  private getMimeCategory(mimeType: string | null): string {
    if (!mimeType) return 'other';
    if (mimeType.startsWith('image/')) return 'images';
    if (mimeType.startsWith('video/')) return 'videos';
    if (mimeType.startsWith('audio/')) return 'audio';
    return 'other';
  }

  /**
   * Increment reference count for a file
   */
  async incrementRefCount(storageKey: string): Promise<void> {
    try {
      await this.prisma.file_assets.updateMany({
        where: { storage_key: storageKey, deleted_at: null },
        data: { ref_count: { increment: 1 } },
      });
    } catch (err) {
      this.logger.warn(`Failed to increment ref_count for ${storageKey}: ${(err as Error).message}`);
    }
  }

  /**
   * Decrement reference count for a file.
   * When ref_count reaches 0, the file becomes eligible for cleanup.
   */
  async decrementRefCount(storageKey: string): Promise<void> {
    try {
      await this.prisma.file_assets.updateMany({
        where: { storage_key: storageKey, deleted_at: null },
        data: { ref_count: { decrement: 1 } },
      });
    } catch (err) {
      this.logger.warn(`Failed to decrement ref_count for ${storageKey}: ${(err as Error).message}`);
    }
  }

  /**
   * Decrement reference count for multiple files (batch operation)
   */
  async decrementRefCountBatch(storageKeys: string[]): Promise<void> {
    if (storageKeys.length === 0) return;

    try {
      await this.prisma.file_assets.updateMany({
        where: { storage_key: { in: storageKeys }, deleted_at: null },
        data: { ref_count: { decrement: 1 } },
      });
    } catch (err) {
      this.logger.warn(`Failed to batch decrement ref_count: ${(err as Error).message}`);
    }
  }

  /**
   * Cleanup orphaned files (ref_count = 0 or deleted_at > 30 days ago)
   */
  async cleanupOrphaned(): Promise<{ deleted: number; errors: number }> {
    const thirtyDaysAgo = Date.now() / 1000 - 30 * 24 * 60 * 60;
    let deleted = 0;
    let errors = 0;

    // Find files to cleanup
    const orphanedFiles = await this.prisma.file_assets.findMany({
      where: {
        OR: [
          { ref_count: 0 },
          { deleted_at: { lt: thirtyDaysAgo, not: null } },
        ],
      },
    });

    for (const file of orphanedFiles) {
      try {
        await this.provider.delete(file.storage_key);
        await this.prisma.file_assets.delete({ where: { id: file.id } });
        deleted++;
      } catch (err) {
        this.logger.warn(`Failed to cleanup file ${file.storage_key}: ${(err as Error).message}`);
        errors++;
      }
    }

    return { deleted, errors };
  }
}

function guessExt(url: string): string {
  const u = url.split('?')[0]!;
  if (u.endsWith('.png')) return 'png';
  if (u.endsWith('.jpg') || u.endsWith('.jpeg')) return 'jpg';
  if (u.endsWith('.webp')) return 'webp';
  if (u.endsWith('.gif')) return 'gif';
  if (u.endsWith('.mp4')) return 'mp4';
  if (u.endsWith('.mp3')) return 'mp3';
  if (u.endsWith('.wav')) return 'wav';
  return 'bin';
}
