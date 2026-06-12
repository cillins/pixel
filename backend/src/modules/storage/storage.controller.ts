/**
 * Storage controller — DELETE files + GET download proxy.
 *
 * Port of `backend/src/api/storage.py` (182 lines).
 */
import {
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Logger,
  Query,
  Res,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import * as dns from 'dns';
import * as net from 'net';
import { StorageService } from './storage.service';

@ApiTags('storage')
@Controller('v1/storage')
export class StorageController {
  private readonly logger = new Logger(StorageController.name);

  constructor(private readonly storage: StorageService) {}

  // ════════════════════════════════════════════════════════════
  // DELETE /v1/storage/files?path=...
  // ════════════════════════════════════════════════════════════

  @Delete('files')
  @ApiOperation({ operationId: 'delete_storage_file', summary: 'Delete a stored file' })
  @ApiQuery({ name: 'path', required: true, description: 'File path or URL to delete' })
  async deleteFile(@Query('path') path: string) {
    if (!path || !path.trim()) {
      throw new HttpException(
        { code: '4000', message: 'File path cannot be empty' },
        HttpStatus.BAD_REQUEST,
      );
    }

    // Blob URLs are client-side only — nothing to delete on server
    if (path.startsWith('blob:')) {
      return { data: { deleted: true, path } };
    }

    let key = path;
    if (/^https?:\/\//.test(path)) {
      try {
        const parsed = new URL(path);
        key = parsed.pathname.replace(/^\//, '');
      } catch {
        // Keep original path
      }
    }

    // Strip local storage prefix /files/
    if (key.startsWith('files/')) {
      key = key.slice(6);
    }

    const success = await this.storage.delete(key);
    if (!success) {
      throw new HttpException(
        { code: '5001', message: 'File not found or deletion failed' },
        HttpStatus.NOT_FOUND,
      );
    }
    return { data: { deleted: true, path: key } };
  }

  // ════════════════════════════════════════════════════════════
  // GET /v1/storage/download?url=...&filename=...
  // ════════════════════════════════════════════════════════════

  @Get('download')
  @ApiOperation({ operationId: 'download_file', summary: 'Proxy download a remote resource' })
  @ApiQuery({ name: 'url', required: true, description: 'Remote URL to download' })
  @ApiQuery({ name: 'filename', required: false, description: 'Optional download filename' })
  async downloadFile(
    @Query('url') url: string,
    @Query('filename') filename: string | undefined,
    @Res() res: Response,
  ) {
    if (!url || !url.trim()) {
      throw new HttpException(
        { code: '4000', message: 'Download url cannot be empty' },
        HttpStatus.BAD_REQUEST,
      );
    }

    // SSRF protection
    if (!(await this.isSafeUrl(url))) {
      throw new HttpException(
        { code: '4000', message: 'URL not allowed (blocks localhost/private IPs)' },
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60_000);

      const upstream = await fetch(url, {
        signal: controller.signal,
        redirect: 'follow',
      });
      clearTimeout(timeout);

      if (!upstream.ok) {
        throw new Error(`Upstream returned ${upstream.status}`);
      }

      const contentType = upstream.headers.get('content-type') ?? 'application/octet-stream';
      const contentLength = upstream.headers.get('content-length');

      // Resolve filename
      let finalName = filename;
      if (!finalName) {
        try {
          const parsed = new URL(url);
          const segments = (parsed.pathname || '').replace(/\/+$/, '').split('/');
          finalName = segments[segments.length - 1] || 'download';
        } catch {
          finalName = 'download';
        }
      }

      res.setHeader('Content-Disposition', `attachment; filename="${finalName}"`);
      res.setHeader('Content-Type', contentType);
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      // Stream body to response
      if (upstream.body) {
        const nodeStream = upstream.body as unknown as NodeJS.ReadableStream;
        nodeStream.pipe(res);
      } else {
        const buffer = Buffer.from(await upstream.arrayBuffer());
        res.send(buffer);
      }
    } catch (err) {
      this.logger.error(`Failed to proxy download for ${url}: ${(err as Error).message}`);
      if (!res.headersSent) {
        res.status(500).send('Failed to download file');
      }
    }
  }

  // ════════════════════════════════════════════════════════════
  // SSRF protection helpers
  // ════════════════════════════════════════════════════════════

  private async isSafeUrl(url: string): Promise<boolean> {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return false;

      const hostname = parsed.hostname;
      if (!hostname) return false;

      // Block localhost variants
      if (['localhost', '127.0.0.1', '::1', '0.0.0.0'].includes(hostname)) return false;

      // Block cloud metadata
      if (hostname === '169.254.169.254') return false;

      // Check if hostname is a raw IP
      if (net.isIP(hostname)) {
        return this.isIpSafe(hostname);
      }

      // Domain name — resolve DNS and validate all IPs
      try {
        const addresses = await dns.promises.resolve4(hostname).catch(() => [] as string[]);
        const addresses6 = await dns.promises.resolve6(hostname).catch(() => [] as string[]);
        const allIps = [...addresses, ...addresses6];
        if (allIps.length === 0) return false;
        return allIps.every((ip) => this.isIpSafe(ip));
      } catch {
        return false;
      }
    } catch {
      return false;
    }
  }

  private isIpSafe(ip: string): boolean {
    try {
      // Block private, loopback, link-local ranges
      if (ip.startsWith('10.')) return false;
      if (ip.startsWith('192.168.')) return false;
      if (ip.startsWith('127.') || ip === '::1') return false;
      if (ip.startsWith('169.254.')) return false;
      if (ip.startsWith('0.')) return false;

      // Check 172.16.0.0 – 172.31.255.255
      if (ip.startsWith('172.')) {
        const parts = ip.split('.');
        const second = parseInt(parts[1] ?? '0', 10);
        if (second >= 16 && second <= 31) return false;
      }

      return true;
    } catch {
      return false;
    }
  }
}
