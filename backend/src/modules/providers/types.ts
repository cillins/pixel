/**
 * Public types for the provider layer.
 *
 * A Provider turns a (model, params) pair into a remote task and lets us
 * poll its terminal state. The ProviderExecutor wraps that with row-level
 * persistence (provider_task_id), timeout, and polling interval.
 *
 * `submit` may throw — submit-time errors are user-facing.
 * `poll` must NOT throw — transient errors map to { status: 'pending' }
 * (so the executor retries) and terminal errors map to { status: 'failed' }.
 */

export type ProviderId =
  | 'dashscope'
  | 'volcengine'
  | 'kling'
  | 'modelscope'
  | 'minimax'
  | 'midjourney'
  | 'openai'
  | 'google'
  | 'anthropic'
  | 'moonshot'
  | 'alibaba';

export type GenerationKind = 'image' | 'video' | 'audio' | 'music' | 'text';

/**
 * Per-call context the executor hands to a provider. Currently used only
 * for BYOK key resolution: when `userId` is set, the provider layer falls
 * back to the user's stored key (after env). Keep this interface minimal —
 * it's not a request-scoped DI container.
 */
export interface ProviderContext {
  /** When set, the provider layer resolves API keys from `user_api_keys` after env fallback. */
  userId?: string;
}

export interface SubmitResult {
  providerTaskId: string;
  requestId?: string;
  meta?: Record<string, unknown>;
  /**
   * Set when a provider completes synchronously inside `submit()` (e.g.
   * DashScope's multimodal sync endpoint). The executor will return this
   * directly without polling.
   */
  immediate?: GenerationOutput;
}

export interface GenerationOutput {
  images?: Array<{ url: string; contentType?: string }>;
  videos?: Array<{ url: string; contentType?: string }>;
  audio?: Array<{ url: string; contentType?: string }>;
  text?: string;
  meta?: Record<string, unknown>;
}

export type PollResult =
  | {
      status: 'pending' | 'processing';
      providerTaskId: string;
    }
  | {
      status: 'succeeded';
      providerTaskId: string;
      result: GenerationOutput;
    }
  | {
      status: 'failed';
      providerTaskId: string;
      error: string;
      code?: string;
    };

export interface Provider {
  readonly id: ProviderId;
  /** Returns true if this provider handles the given model key. */
  supports(modelKey: string): boolean;
  /** Kinds this provider can produce — used for routing + early validation. */
  readonly kinds: readonly GenerationKind[];
  /**
   * Enqueue a generation. Throws ProviderError on submit failure.
   * Returns the remote task id we can later poll.
   */
  submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult>;
  /**
   * Poll a known task id. NEVER throws — transient errors become
   * `{status:'pending'}` so the executor can retry on the next tick.
   */
  poll(
    modelKey: string,
    providerTaskId: string,
    ctx?: ProviderContext,
  ): Promise<PollResult>;
}

/**
 * Parses the composite "provider/model_key" string the API accepts.
 * Throws on malformed input.
 */
export function parseModel(
  composite: string,
): { provider: ProviderId; modelKey: string } {
  const idx = composite.indexOf('/');
  if (idx <= 0 || idx === composite.length - 1) {
    throw new Error(
      `Invalid model string: ${composite} (expected "provider/model_key")`,
    );
  }
  return {
    provider: composite.slice(0, idx) as ProviderId,
    modelKey: composite.slice(idx + 1),
  };
}
