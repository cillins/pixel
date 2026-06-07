import { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

/**
 * VolcengineHttp — shared HTTP client for VolcEngine (ByteDance Ark).
 * Auth resolution: env `VOLCENGINE_API_KEY` first, then user-stored key.
 *
 * Note: image and video use different base URLs, so this client uses
 * absolute paths via the axios instance.
 */
@Injectable()
export class VolcengineHttp {
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(VolcengineHttp.name);

  constructor(private readonly userApiKeys: UserApiKeysService) {
    this.client = createAxiosClient({
      baseURL: 'https://ark.cn-beijing.volces.com/api/v3',
      authHeader: () => {
        const k = process.env.VOLCENGINE_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 60_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'volcengine',
    });
  }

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
      throw new ProviderError((err as Error).message, 'volcengine', undefined, true);
    }
  }

  async get<T = unknown>(
    path: string,
    options?: { timeoutMs?: number; userId?: string },
  ): Promise<T> {
    const { timeoutMs, userId } = options ?? {};
    try {
      const merged = await this.mergeHeaders(undefined, userId);
      const response = await this.client.get<T>(path, { timeout: timeoutMs, headers: merged });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError((err as Error).message, 'volcengine', undefined, true);
    }
  }

  async assertKey(userId?: string): Promise<void> {
    const env = process.env.VOLCENGINE_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'volcengine');
      if (k) return;
    }
    throw new ProviderError(
      'VOLCENGINE_API_KEY is not set',
      'volcengine',
      'NO_API_KEY',
      false,
    );
  }

  private async mergeHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    const out: Record<string, string> = { ...headers };
    if (!out.Authorization) {
      const env = process.env.VOLCENGINE_API_KEY ?? null;
      if (env) {
        out.Authorization = `Bearer ${env}`;
      } else if (userId) {
        const k = await this.userApiKeys.getDecryptedKey(userId, 'volcengine');
        if (k) out.Authorization = `Bearer ${k}`;
      }
    }
    return out;
  }
}
