import { AxiosInstance } from 'axios';
import { Injectable } from '@nestjs/common';
import {
  createAxiosClient,
  ProviderError,
} from '../../../common/http/axios-client.factory';
import { DASHSCOPE_BASE_URLS, DashScopeRegion } from './dashscope.types';
import { UserApiKeysService } from '../../user-api-keys/user-api-keys.service';

export interface DashScopeHttpOptions {
  region?: DashScopeRegion;
  apiKey?: () => string | null;
  /**
   * Per-request timeout in ms. The submit endpoint is fast (returns a
   * task id), so 30s is plenty. The poll endpoint is also fast.
   */
  timeoutMs?: number;
}

/**
 * DashScopeHttp — thin wrapper around our shared axios client. Holds the
 * base URL and the auth header callback.
 *
 * Auth resolution: `authHeader` is the **fallback** used when a service
 * call doesn't set its own `Authorization` header (no `userId` context).
 * Call sites that have a `userId` (BYOK path) should call
 * `authHeaders(userId)` and pass the result into `options.headers` so
 * the per-request key wins over the env-only fallback.
 */
@Injectable()
export class DashScopeHttp {
  readonly baseURL: string;
  private readonly client: AxiosInstance;

  constructor(private readonly userApiKeys: UserApiKeysService) {
    const region: DashScopeRegion =
      (process.env.DASHSCOPE_REGION as DashScopeRegion) || 'cn';
    this.baseURL = DASHSCOPE_BASE_URLS[region];
    this.client = createAxiosClient({
      baseURL: this.baseURL,
      // Lazy: read the env on every request so tests can flip the key
      // mid-process and the executor doesn't need a refresh callback.
      authHeader: () => {
        const k = process.env.DASHSCOPE_API_KEY ?? null;
        return k ? `Bearer ${k}` : null;
      },
      timeoutMs: 30_000,
      maxRetries: 3,
      retryOn: [429, 500, 502, 503, 504],
      providerId: 'dashscope',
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
        'dashscope',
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
        'dashscope',
        undefined,
        true,
      );
    }
  }

  /**
   * Throws `ProviderError('NO_API_KEY')` if neither env nor the user's
   * stored key yields a value. Use this as the very first line of
   * `submit()` and `poll()` so the executor sees a clean error.
   */
  async assertKey(userId?: string): Promise<void> {
    const env = process.env.DASHSCOPE_API_KEY ?? null;
    if (env) return;
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'dashscope');
      if (k) return;
    }
    throw new ProviderError(
      'DASHSCOPE_API_KEY is not set',
      'dashscope',
      'NO_API_KEY',
      false,
    );
  }

  /**
   * Resolve per-request Authorization and merge into the call-site's
   * `headers`. The explicit `headers` win (so callers can override), but
   * the per-request `Authorization` is only set when no `Authorization`
   * was already supplied by the caller.
   */
  private async mergeAuthHeaders(
    headers: Record<string, string> | undefined,
    userId: string | undefined,
  ): Promise<Record<string, string>> {
    if (headers?.Authorization) {
      // Caller supplied an explicit key — trust it.
      return headers;
    }
    const env = process.env.DASHSCOPE_API_KEY ?? null;
    if (env) {
      return { ...headers, Authorization: `Bearer ${env}` };
    }
    if (userId) {
      const k = await this.userApiKeys.getDecryptedKey(userId, 'dashscope');
      if (k) {
        return { ...headers, Authorization: `Bearer ${k}` };
      }
    }
    return headers ?? {};
  }
}
