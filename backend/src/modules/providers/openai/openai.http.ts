import { AxiosInstance } from 'axios';
import { Injectable, Logger } from '@nestjs/common';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { OPENAI_DEFAULT_BASE_URL } from './openai.types';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

/**
 * OpenAIHttp — HTTP client for OpenAI API.
 * Auth: env `OPENAI_API_KEY` or user-stored key for the `openai` provider.
 * Base URL can be overridden via `OPENAI_BASE_URL` for Azure/proxy setups.
 */
@Injectable()
export class OpenAIHttp {
  readonly baseURL: string;
  private readonly client: AxiosInstance;
  private readonly logger = new Logger(OpenAIHttp.name);

  constructor(private readonly userApiKeys: UserApiKeysService) {
    this.baseURL = process.env.OPENAI_BASE_URL || OPENAI_DEFAULT_BASE_URL;
    this.client = createAxiosClient({
      baseURL: this.baseURL,
      authHeader: () => {
        const k = process.env.OPENAI_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 120_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'openai',
    });
  }

  async post<T = unknown>(
    path: string,
    body: unknown,
    options?: { headers?: Record<string, string>; timeoutMs?: number; userId?: string; responseType?: string },
  ): Promise<T> {
    const { headers, timeoutMs, userId, responseType } = options ?? {};
    try {
      const merged = await this.mergeHeaders(headers, userId);
      const response = await this.client.post<T>(path, body, {
        headers: merged,
        timeout: timeoutMs,
        responseType: responseType as any,
      });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError((err as Error).message, 'openai', undefined, true);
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
      throw new ProviderError((err as Error).message, 'openai', undefined, true);
    }
  }

  async assertKey(userId?: string): Promise<void> {
    const env = process.env.OPENAI_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'openai');
      if (k) return;
    }
    throw new ProviderError('OPENAI_API_KEY is not set', 'openai', 'NO_API_KEY', false);
  }

  private async mergeHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    const out: Record<string, string> = { ...headers };
    if (!out.Authorization) {
      const env = process.env.OPENAI_API_KEY ?? null;
      if (env) {
        out.Authorization = `Bearer ${env}`;
      } else if (userId) {
        const k = await this.userApiKeys.getDecryptedKey(userId, 'openai');
        if (k) out.Authorization = `Bearer ${k}`;
      }
    }
    return out;
  }
}
