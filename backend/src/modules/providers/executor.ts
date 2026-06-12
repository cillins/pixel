import { Injectable, Logger } from '@nestjs/common';
import { ProviderRegistry } from './registry';
import { GenerationOutput, Provider, ProviderContext } from './types';
import { ProviderError } from '../../common/http/axios-client.factory';
import { TASK_CONFIGS } from '../tasks/task-config';

export interface ExecuteOptions {
  taskId: string;
  composite: string;          // "provider/model_key"
  params: Record<string, unknown>;
  /**
   * Called after the provider returns its remote task id. Lets the caller
   * persist provider_task_id on the row (so cancel + re-list work mid-flight).
   */
  onSubmitted?: (providerTaskId: string) => Promise<void>;
  /** Wall-clock budget. Defaults to TASK_CONFIGS[type].timeoutSeconds * 1000. */
  timeoutMs?: number;
  /** Poll cadence. Default 3000ms. */
  pollIntervalMs?: number;
  /**
   * Owning user id. When set, the provider layer falls back to a user-stored
   * API key (after the env var). Used for BYOK.
   */
  userId?: string;
}

/**
 * ProviderExecutor — what the BullMQ worker calls.
 *
 *   1. Resolve the provider for the composite model string.
 *   2. Call `provider.submit()` and persist provider_task_id.
 *   3. Poll `provider.poll()` until terminal or timeout.
 *   4. Return the normalized GenerationOutput.
 *
 * Does NOT download/upload media — that lives in the processor, so the
 * executor stays storage-agnostic.
 */
@Injectable()
export class ProviderExecutor {
  private readonly logger = new Logger(ProviderExecutor.name);

  constructor(private readonly registry: ProviderRegistry) {}

  async execute(opts: ExecuteOptions): Promise<GenerationOutput> {
    const { provider, modelKey } = this.registry.lookup(opts.composite);
    const pollInterval = opts.pollIntervalMs ?? 3000;
    const ctx: ProviderContext = { userId: opts.userId };

    const submitResult = await provider.submit(modelKey, opts.params, ctx);
    if (submitResult.immediate) {
      // Synchronous provider — done in one shot. Persist the (synthetic) task
      // id if the caller asked us to, then return.
      if (opts.onSubmitted) {
        try {
          await opts.onSubmitted(submitResult.providerTaskId);
        } catch {
          // best-effort, same as below
        }
      }
      return {
        ...submitResult.immediate,
        meta: {
          ...(submitResult.immediate.meta ?? {}),
          provider_task_id: submitResult.providerTaskId,
          request_id: submitResult.requestId,
        },
      };
    }
    if (!submitResult.providerTaskId) {
      throw new ProviderError(
        'Provider did not return a task id',
        provider.id,
        'NO_TASK_ID',
        false,
      );
    }
    if (opts.onSubmitted) {
      try {
        await opts.onSubmitted(submitResult.providerTaskId);
      } catch (err) {
        // Persisting provider_task_id is best-effort. If the DB is down we
        // still want the worker to recover on the next pickup.
        this.logger.warn(
          `Failed to persist provider_task_id for ${opts.taskId}: ${(err as Error).message}`,
        );
      }
    }

    const start = Date.now();
    const budget = opts.timeoutMs ?? this.defaultTimeoutMs(opts.composite);

    while (true) {
      if (Date.now() - start > budget) {
        throw new ProviderError(
          `Provider task exceeded ${Math.round(budget / 1000)}s budget`,
          provider.id,
          'TIMEOUT',
          false,
        );
      }

      await sleep(pollInterval);
      let poll;
      try {
        poll = await provider.poll(modelKey, submitResult.providerTaskId, ctx);
      } catch (err) {
        // `poll` must not throw, but a buggy provider might. Treat as
        // transient — keep polling until the budget runs out.
        this.logger.warn(
          `poll threw for ${opts.composite} task ${submitResult.providerTaskId}: ${(err as Error).message}`,
        );
        continue;
      }

      if (poll.status === 'succeeded') {
        return { ...poll.result, meta: { ...poll.result.meta, provider_task_id: poll.providerTaskId } };
      }
      if (poll.status === 'failed') {
        throw new ProviderError(
          poll.error,
          provider.id,
          poll.code,
          false,
        );
      }
      // pending / processing → loop
    }
  }

  private defaultTimeoutMs(composite: string): number {
    // Look up the per-type config from the task-config map. We don't have
    // the type at this layer — the caller can pass timeoutMs explicitly.
    // Defaulting to 5 minutes is safe for any of the current task types.
    void composite;
    return 5 * 60_000;
  }
}

// Re-export for convenience so the processor can import both from one place.
export { TASK_CONFIGS };

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
