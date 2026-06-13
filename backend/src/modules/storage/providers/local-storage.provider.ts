import { promises as fs } from 'fs';
import { createHash } from 'crypto';
import { dirname, join, resolve, sep } from 'path';
import { StorageProvider, SaveResult } from '../storage.types';

export interface LocalStorageOptions {
  rootDir: string;
  urlPrefix: string;
}

/**
 * LocalStorageProvider — writes to a directory and produces a relative URL.
 * Used in dev. The Express static mount in main.ts serves
 * `<rootDir>/**` at `<urlPrefix>/**` so the URLs are reachable.
 *
 * Mirrors Python's `LocalStorageProvider` with the same path-traversal
 * guard: `realpath` is resolved before write/delete, and any path that
 * escapes `rootDir` is rejected.
 */
export class LocalStorageProvider implements StorageProvider {
  readonly name = 'local';

  constructor(private readonly opts: LocalStorageOptions) {}

  private fullPath(p: string): string {
    if (!p || p === '.' || p === '/') {
      throw new Error(`Invalid storage path: ${JSON.stringify(p)}`);
    }
    if (p.startsWith('/')) p = p.slice(1);
    const full = resolve(join(this.opts.rootDir, p));
    const root = resolve(this.opts.rootDir);
    if (!full.startsWith(root + sep) && full !== root) {
      throw new Error(`Path traversal attempt detected: ${p}`);
    }
    return full;
  }

  async save(path: string, data: Buffer, contentType?: string): Promise<SaveResult> {
    const full = this.fullPath(path);
    await fs.mkdir(dirname(full), { recursive: true });
    await fs.writeFile(full, data);

    // Calculate content hash
    const contentHash = createHash('sha256').update(data).digest('hex');

    return {
      url: this.getUrl(path),
      storageKey: path,
      sizeBytes: data.length,
      contentHash,
    };
  }

  async delete(path: string): Promise<boolean> {
    const full = this.fullPath(path);
    // Don't delete the root.
    if (resolve(full) === resolve(this.opts.rootDir)) return false;
    try {
      await fs.rm(full, { recursive: true, force: true });
      return true;
    } catch {
      return false;
    }
  }

  async exists(path: string): Promise<boolean> {
    try {
      await fs.access(this.fullPath(path));
      return true;
    } catch {
      return false;
    }
  }

  getUrl(path: string): string {
    if (path.startsWith('/')) path = path.slice(1);
    const prefix = this.opts.urlPrefix.startsWith('/')
      ? this.opts.urlPrefix
      : '/' + this.opts.urlPrefix;
    return `${prefix}/${path}`;
  }
}
