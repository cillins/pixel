import { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { MINIMAX_BASE_URL } from './minimax.types';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

/**
 * MiniMaxHttp — shared HTTP client for all MiniMax services (video, audio,
 * image, music). Auth is Bearer token + optional x-minimax-group-id header.
 *
 * Auth resolution: env `MINIMAX_API_KEY` first, then user-stored key for the
 * `minimax` provider (BYOK). Group ID from `MINIMAX_GROUP_ID` env var.
 */
@Injectable()
export class MiniMaxHttp {
  readonly baseURL = MINIMAX_BASE_URL;
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(MiniMaxHttp.name);

  constructor(private readonly userApiKeys: UserApiKeysService) {
    this.client = createAxiosClient({
      baseURL: this.baseURL,
      authHeader: () => {
        const k = process.env.MINIMAX_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 30_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'minimax',
    });
  }

  /** POST with auth + optional group-id header injection. */
  async post<T = unknown>(
    path: string,
    body: unknown,
    options?: { headers?: Record<string, string>; timeoutMs?: number; userId?: string },
  ): Promise<T> {
    const { headers, timeoutMs, userId } = options ?? {};
    try {
      const merged = await this.mergeHeaders(headers, userId);
      const response = await this.client.post<T>(path, body, {
        headers: merged,
        timeout: timeoutMs,
      });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError(
        (err as Error).message,
        'minimax',
        undefined,
        true,
      );
    }
  }

  /** GET with auth + optional group-id header injection. */
  async get<T = unknown>(
    path: string,
    options?: { timeoutMs?: number; userId?: string; headers?: Record<string, string> },
  ): Promise<T> {
    const { timeoutMs, userId, headers } = options ?? {};
    try {
      const merged = await this.mergeHeaders(headers, userId);
      const response = await this.client.get<T>(path, {
        timeout: timeoutMs,
        headers: merged,
      });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError(
        (err as Error).message,
        'minimax',
        undefined,
        true,
      );
    }
  }

  /**
   * GET an absolute URL (e.g. download_url from MiniMax task result).
   * Does NOT inject MiniMax auth — used for fetching generated media.
   */
  async getAbsolute<T = unknown>(url: string, timeoutMs = 120_000): Promise<T> {
    const axios = (await import('axios')).default;
    const response = await axios.get<T>(url, { timeout: timeoutMs, responseType: 'arraybuffer' });
    return response.data;
  }

  async assertKey(userId?: string): Promise<void> {
    const env = process.env.MINIMAX_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'minimax');
      if (k) return;
    }
    throw new ProviderError(
      'MINIMAX_API_KEY is not set',
      'minimax',
      'NO_API_KEY',
      false,
    );
  }

  /**
   * Validate MiniMax `base_resp` status. Throws ProviderError on non-zero status.
   */
  ensureSuccess(data: { base_resp?: { status_code?: number; status_msg?: string } }, context: string): void {
    const baseResp = data.base_resp;
    const code = baseResp?.status_code;
    if (code !== undefined && code !== null && code !== 0) {
      const msg = baseResp?.status_msg ?? 'unknown error';
      throw new ProviderError(
        `MiniMax ${context} failed: ${code} ${msg}`,
        'minimax',
        String(code),
        false,
      );
    }
  }

  /** Extract task_id from various response shapes. */
  extractTaskId(data: Record<string, unknown>): string | null {
    const candidates = [
      data.task_id,
      data.id,
      (data.data as Record<string, unknown> | undefined)?.task_id,
      (data.data as Record<string, unknown> | undefined)?.id,
    ];
    for (const c of candidates) {
      if (c) return String(c);
    }
    return null;
  }

  private async mergeHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    const out: Record<string, string> = { ...headers };

    // Auth
    if (!out.Authorization) {
      const env = process.env.MINIMAX_API_KEY ?? null;
      if (env) {
        out.Authorization = `Bearer ${env}`;
      } else if (userId) {
        const k = await this.userApiKeys.getDecryptedKey(userId, 'minimax');
        if (k) out.Authorization = `Bearer ${k}`;
      }
    }

    // Group ID
    const groupId = process.env.MINIMAX_GROUP_ID;
    if (groupId && !out['x-minimax-group-id']) {
      out['x-minimax-group-id'] = groupId;
    }

    return out;
  }
}
