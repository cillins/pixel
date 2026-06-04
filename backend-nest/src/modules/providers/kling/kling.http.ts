import { AxiosInstance } from 'axios';
import { Injectable } from '@nestjs/common';
import { createAxiosClient, ProviderError } from '../../../common/http/axios-client.factory';
import { KLING_BASE_URL } from './kling.types';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

/**
 * KlingHttp — thin wrapper around our shared axios client. Mirrors
 * `DashScopeHttp` exactly except for the env var (`KLING_API_KEY`) and the
 * provider id used in error messages. The HTTP wire format and base URL
 * are DashScope Bailian's; the key is what makes this an independent
 * provider.
 *
 * Auth resolution mirrors DashScopeHttp: env first, then user-stored key
 * for the `kling` provider (BYOK).
 */
@Injectable()
export class KlingHttp {
  readonly baseURL = KLING_BASE_URL;
  private readonly client: AxiosInstance;

  constructor(private readonly userApiKeys: UserApiKeysService) {
    this.client = createAxiosClient({
      baseURL: this.baseURL,
      authHeader: () => {
        const k = process.env.KLING_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 30_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'kling',
    });
  }

  /** POST a JSON body to an absolute or base-relative path. */
  async post<T = unknown>(
    path: string,
    body: unknown,
    options?: { headers?: Record<string, string>; timeoutMs?: number; userId?: string },
  ): Promise<T> {
    const { headers, timeoutMs, userId } = options ?? {};
    try {
      const response = await this.client.post<T>(path, body, {
        headers: await this.mergeAuthHeaders(headers, userId),
        timeout: timeoutMs,
      });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError(
        (err as Error).message,
        'kling',
        undefined,
        true,
      );
    }
  }

  /** GET a path. */
  async get<T = unknown>(
    path: string,
    options?: { timeoutMs?: number; userId?: string },
  ): Promise<T> {
    const { timeoutMs, userId } = options ?? {};
    try {
      const response = await this.client.get<T>(path, {
        timeout: timeoutMs,
        headers: await this.mergeAuthHeaders(undefined, userId),
      });
      return response.data;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      throw new ProviderError(
        (err as Error).message,
        'kling',
        undefined,
        true,
      );
    }
  }

  async assertKey(userId?: string): Promise<void> {
    const env = process.env.KLING_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'kling');
      if (k) return;
    }
    throw new ProviderError(
      'KLING_API_KEY is not set',
      'kling',
      'NO_API_KEY',
      false,
    );
  }

  private async mergeAuthHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    if (headers?.Authorization) {
      return headers;
    }
    const env = process.env.KLING_API_KEY ?? null;
    if (env) {
      return { ...headers, Authorization: `Bearer ${env}` };
    }
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'kling');
      if (k) {
        return { ...headers, Authorization: `Bearer ${k}` };
      }
    }
    return headers ?? {};
  }
}
