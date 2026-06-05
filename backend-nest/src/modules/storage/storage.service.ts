import { Inject, Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import { StorageProvider } from './storage.types';
import { STORAGE_PROVIDER } from './storage.tokens';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    @Inject(STORAGE_PROVIDER) private readonly provider: StorageProvider,
  ) {}

  get providerName(): string {
    return this.provider.name;
  }

  async save(
    path: string,
    data: Buffer,
    contentType?: string,
  ): Promise<string> {
    return this.provider.save(path, data, contentType);
  }

  getUrl(path: string): string {
    return this.provider.getUrl(path);
  }

  async delete(path: string): Promise<boolean> {
    return this.provider.delete(path);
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
      return await this.provider.save(key, buffer, ct);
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
   * local URL on the local provider, or the original URL if the provider
   * is OSS and we don't want to re-host.
   */
  async proxyUrl(url: string): Promise<{ data: { url: string } }> {
    if (!url) return { data: { url } };
    if (url.startsWith('/')) return { data: { url } };
    // Hash the URL into a stable key so the same image isn't re-fetched.
    const crypto = await import('crypto');
    const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 16);
    const ext = guessExt(url);
    const key = `proxy/${hash}.${ext}`;
    const stored = await this.saveFromUrl(url, key);
    return { data: { url: stored ?? url } };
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
