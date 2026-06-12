import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';

/**
 * ProviderError — single error shape every provider throws. The processor
 * surfaces this directly to the user, so messages should be safe to expose.
 */
export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly code?: string,
    public readonly retryable: boolean = false,
    public readonly httpStatus?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export interface AxiosClientOptions {
  baseURL: string;
  /** Returns the Authorization header value, or null to skip. Lazy so we can refresh. */
  authHeader?: () => string | null;
  /** Per-request timeout. Default 30s. */
  timeoutMs?: number;
  /** How many times to retry transient failures. Default 3. */
  maxRetries?: number;
  /** Status codes that trigger a retry. Default [429, 500, 502, 503, 504]. */
  retryOn?: number[];
  /** Provider id for error context. */
  providerId: string;
}

const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_MAX_RETRIES = 3;
const DEFAULT_RETRY_ON = [429, 500, 502, 503, 504];

/**
 * Builds an axios instance with:
 *   - Optional `Authorization` header injected on every request (lazy)
 *   - Exponential-backoff retry on 429 / 5xx, honours `Retry-After` if present
 *   - All failures normalised into `ProviderError`
 *
 * We keep the retries conservative (3) and only on truly transient codes —
 * 4xx other than 429 are surfaced immediately because the API key is wrong
 * and retrying just wastes a minute.
 */
export function createAxiosClient(opts: AxiosClientOptions): AxiosInstance {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryOn = opts.retryOn ?? DEFAULT_RETRY_ON;

  const client = axios.create({
    baseURL: opts.baseURL,
    timeout: timeoutMs,
    // Don't auto-throw on any status — let the interceptor decide.
    validateStatus: () => true,
  });

  client.interceptors.request.use((config) => {
    const auth = opts.authHeader?.();
    if (auth && !config.headers.Authorization) {
      config.headers.Authorization = auth;
    }
    return config;
  });

  client.interceptors.response.use(async (response) => {
    if (response.status >= 200 && response.status < 300) {
      return response;
    }

    const err = await classifyError(response, opts.providerId);
    if (err.retryable && shouldRetry(response.config, maxRetries, retryOn)) {
      await sleep(retryDelayMs(response, response.config.__attempt ?? 0));
      response.config.__attempt = (response.config.__attempt ?? 0) + 1;
      return client.request(response.config);
    }
    throw err;
  });

  return client;
}

// Augment AxiosRequestConfig with our retry counter without exporting it.
declare module 'axios' {
  export interface AxiosRequestConfig {
    __attempt?: number;
  }
}

async function classifyError(
  response: { status: number; data: unknown; config: AxiosRequestConfig },
  providerId: string,
): Promise<ProviderError> {
  // DashScope / OSS / S3 all return JSON with `code` + `message` on errors.
  const body = (response.data ?? {}) as Record<string, unknown>;
  const code = typeof body.code === 'string' ? body.code : undefined;
  const message =
    typeof body.message === 'string'
      ? body.message
      : `HTTP ${response.status}`;
  const retryable = [429, 500, 502, 503, 504].includes(response.status);
  return new ProviderError(message, providerId, code, retryable, response.status);
}

function shouldRetry(
  config: AxiosRequestConfig,
  maxRetries: number,
  retryOn: number[],
): boolean {
  const status = (config as unknown as { __status?: number }).__status;
  if (status === undefined) return false;
  if ((config.__attempt ?? 0) >= maxRetries) return false;
  return retryOn.includes(status);
}

function retryDelayMs(
  response: { status: number; headers: unknown },
  attempt: number,
): number {
  // Honour Retry-After (seconds) if the server sent it. Headers in axios
  // are either a plain object or an AxiosHeaders instance; we duck-type.
  const raw = response.headers as Record<string, unknown> | undefined;
  const retryAfter = Number(raw?.['retry-after']);
  if (Number.isFinite(retryAfter) && retryAfter >= 0) {
    return Math.min(retryAfter * 1000, 30_000);
  }
  // 1s, 2s, 4s, 8s ... cap at 30s.
  return Math.min(1000 * 2 ** attempt, 30_000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Helper for callers that prefer a typed wrapper around axios's get/post.
 * Captures the response status in a way our retry interceptor can read.
 */
export async function safeRequest<T>(
  client: AxiosInstance,
  config: AxiosRequestConfig,
): Promise<T> {
  try {
    const response = await client.request<T>(config);
    (config as unknown as { __status?: number }).__status = response.status;
    return response.data;
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof AxiosError) {
      throw new ProviderError(
        err.message,
        'unknown',
        err.code,
        true,
        err.response?.status,
      );
    }
    throw err;
  }
}
