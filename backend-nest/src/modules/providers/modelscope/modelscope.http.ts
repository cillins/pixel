import { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { MODELSCOPE_BASE_URL } from './modelscope.types';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

/**
 * ModelScopeHttp — HTTP client for ModelScope inference API.
 * Auth: env `MODELSCOPE_API_KEY` or user-stored key.
 */
@Injectable()
export class ModelScopeHttp {
  readonly baseURL = MODELSCOPE_BASE_URL;
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(ModelScopeHttp.name);

  constructor(private readonly userApiKeys: UserApiKeysService) {
    this.client = createAxiosClient({
      baseURL: this.baseURL,
      authHeader: () => {
        const k = process.env.MODELSCOPE_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 30_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'modelscope',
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
      const response = await this.client.post<T>(path, body, { headers: merged, timeout: timeoutMs });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError((err as Error).message, 'modelscope', undefined, true);
    }
  }

  async get<T = unknown>(
    path: string,
    options?: { timeoutMs?: number; userId?: string; headers?: Record<string, string> },
  ): Promise<T> {
    const { timeoutMs, userId, headers } = options ?? {};
    try {
      const merged = await this.mergeHeaders(headers, userId);
      const response = await this.client.get<T>(path, { timeout: timeoutMs, headers: merged });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError((err as Error).message, 'modelscope', undefined, true);
    }
  }

  async assertKey(userId?: string): Promise<void> {
    const env = process.env.MODELSCOPE_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'modelscope');
      if (k) return;
    }
    throw new ProviderError('MODELSCOPE_API_KEY is not set', 'modelscope', 'NO_API_KEY', false);
  }

  private async mergeHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    const out: Record<string, string> = { ...headers };
    if (!out.Authorization) {
      const env = process.env.MODELSCOPE_API_KEY ?? null;
      if (env) {
        out.Authorization = `Bearer ${env}`;
      } else if (userId) {
        const k = await this.userApiKeys.getDecryptedKey(userId, 'modelscope');
        if (k) out.Authorization = `Bearer ${k}`;
      }
    }
    return out;
  }
}
