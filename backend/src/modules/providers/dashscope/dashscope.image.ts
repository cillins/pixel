import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { AiProvider } from '../ai-provider.decorator';
import { ProviderError } from '../../../common/http/axios-client.factory';
import { ModelConfigService } from '../../config/model-config.service';
import {
  GenerationOutput,
  PollResult,
  Provider,
  ProviderContext,
  SubmitResult,
} from '../types';
import { DashScopeHttp } from './dashscope.http';
import {
  DashScopeImageParameters,
  DashScopePollResponse,
  DashScopeSubmitRequest,
  DashScopeSubmitResponse,
  DashScopeUsage,
} from './dashscope.types';

/**
 * DashscopeImageService — covers all DashScope image models in one class.
 * Mirrors the Python backend's WanImageService + QwenImageService +
 * ZImageService combined behaviour.
 *
 * Routing:
 *   - `wan2.7-image`, `wan2.7-image-pro`
 *     → unified async endpoint `image-generation/generation` with
 *       `X-DashScope-Async: enable` (returns a `task_id`)
 *   - `qwen-image-2.0`, `qwen-image-2.0-pro` (sync only)
 *     → multimodal sync endpoint; submit returns the result directly
 *   - `z-image`, `z-image-turbo` (sync only)
 *     → multimodal sync endpoint; submit returns the result directly
 *
 * All async paths share the `GET /tasks/{id}` polling endpoint.
 */
@Injectable()
@AiProvider()
export class DashscopeImageService implements Provider {
  readonly id = 'dashscope' as const;
  readonly kinds = ['image'] as const;

  private readonly logger = new Logger(DashscopeImageService.name);

  // Model keys this service owns. Sorted longest-first so e.g. `qwen-image-2.0-pro`
  // doesn't get grabbed by `qwen-image-2.0`. The bare `z-image` entry also
  // matches `z-image-turbo`.
  private static readonly MODEL_PREFIXES = [
    'qwen-image-2.0-pro',
    'qwen-image-2.0',
    'wan2.7-image-pro',
    'wan2.7-image',
    'z-image',
  ];

  constructor(
    private readonly http: DashScopeHttp,
    private readonly modelConfig: ModelConfigService,
  ) {}

  /**
   * Resolve model key to the actual DashScope API model name via variants.
   *
   * Image config defines variants like:
   *   - z-image → t2i: "z-image-turbo"
   *   - wan2.7-image → t2i: "wan2.7-t2i", i2i: "wan2.7-i2i"
   *
   * The raw model key (e.g. "z-image") is NOT a valid DashScope API model
   * name — we must resolve it to the variant (e.g. "z-image-turbo").
   */
  private resolveModelKey(modelKey: string, params: Record<string, unknown>): string {
    const cfg = this.modelConfig.getConfig(`dashscope/${modelKey}`);
    const variants = cfg?.variants ?? {};
    if (Object.keys(variants).length === 0) return modelKey;

    const hasImages = Array.isArray(params.imageInputs) && params.imageInputs.length > 0;
    if (hasImages && variants['i2i']) return variants['i2i'];
    if (variants['t2i']) return variants['t2i'];
    return modelKey;
  }

  supports(modelKey: string): boolean {
    return DashscopeImageService.MODEL_PREFIXES.some((p) =>
      modelKey.startsWith(p),
    );
  }

  // ===========================================================================
  // submit
  // ===========================================================================

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    // Resolve model key to actual API model name (e.g. z-image → z-image-turbo)
    const resolvedModelKey = this.resolveModelKey(modelKey, params);

    if (this.isZImage(modelKey)) {
      return this.submitZImageSync(resolvedModelKey, params, ctx?.userId);
    }
    if (this.isQwenMultimodal(modelKey)) {
      return this.submitQwenMultimodalSync(resolvedModelKey, params, ctx?.userId);
    }
    // Default: unified async endpoint (wan2.7 image, qwen-image t2i)
    return this.submitUnifiedAsync(resolvedModelKey, params, ctx?.userId);
  }

  // ----------------------------------------------------------------------------
  // Path: z-image (sync, multimodal endpoint)
  // ----------------------------------------------------------------------------

  private async submitZImageSync(
    modelKey: string,
    params: Record<string, unknown>,
    userId?: string,
  ): Promise<SubmitResult> {
    const prompt = this.requirePrompt(params);
    const content: Array<{ text?: string; image?: string }> = [{ text: prompt }];
    for (const img of this.asStringArray(params.images)) {
      content.push({ image: img });
    }
    const body: DashScopeSubmitRequest = {
      model: modelKey,
      input: { messages: [{ role: 'user', content }] },
      parameters: this.buildParameters(params, { n: 1 }),
    };
    const response = await this.http.post<DashScopeSubmitResponse>(
      '/services/aigc/multimodal-generation/generation',
      body,
      { timeoutMs: 90_000, userId },
    );
    const out = response.output ?? {};
    const images = this.extractImages(out);
    if (images.length === 0) {
      throw new ProviderError(
        `z-image returned no images: ${response.message ?? 'unknown error'}`,
        'dashscope',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: `sync-${randomUUID()}`,
      requestId: response.request_id,
      immediate: {
        images: images.map((url) => ({ url, contentType: 'image/png' })),
        meta: { request_id: response.request_id, usage: undefined },
      },
    };
  }

  // ----------------------------------------------------------------------------
  // Path: qwen multimodal (sync)
  // ----------------------------------------------------------------------------

  private async submitQwenMultimodalSync(
    modelKey: string,
    params: Record<string, unknown>,
    userId?: string,
  ): Promise<SubmitResult> {
    const prompt = this.requirePrompt(params);
    const content: Array<{ text?: string; image?: string }> = [];
    for (const img of this.asStringArray(params.images)) {
      content.push({ image: img });
    }
    content.push({ text: prompt });
    const body: DashScopeSubmitRequest = {
      model: modelKey,
      input: { messages: [{ role: 'user', content }] },
      parameters: this.buildParameters(params, { n: 1 }),
    };
    const response = await this.http.post<DashScopeSubmitResponse>(
      '/services/aigc/multimodal-generation/generation',
      body,
      { timeoutMs: 90_000, userId },
    );
    const out = response.output ?? {};
    const images = this.extractImages(out);
    if (images.length === 0) {
      throw new ProviderError(
        `qwen multimodal returned no images: ${response.message ?? 'unknown error'}`,
        'dashscope',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: `sync-${randomUUID()}`,
      requestId: response.request_id,
      immediate: {
        images: images.map((url) => ({ url, contentType: 'image/png' })),
        meta: { request_id: response.request_id },
      },
    };
  }

  // ----------------------------------------------------------------------------
  // Path: unified async (wan2.7+, qwen-image t2i)
  // ----------------------------------------------------------------------------

  private async submitUnifiedAsync(
    modelKey: string,
    params: Record<string, unknown>,
    userId?: string,
  ): Promise<SubmitResult> {
    const prompt = this.requirePrompt(params);
    const content: Array<{ text?: string; image?: string }> = [{ text: prompt }];
    for (const img of this.asStringArray(params.images)) {
      content.push({ image: img });
    }
    const body: DashScopeSubmitRequest = {
      model: modelKey,
      input: { messages: [{ role: 'user', content }] },
      parameters: this.buildParameters(params, { n: 1 }),
    };
    // The `X-DashScope-Async: enable` header is what makes the unified
    // endpoint return a task_id. Without it DashScope treats the call as
    // sync and errors out for async-only models.
    const response = await this.http.post<DashScopeSubmitResponse>(
      '/services/aigc/image-generation/generation',
      body,
      { headers: { 'X-DashScope-Async': 'enable' }, userId },
    );
    const out = response.output ?? {};
    if (!out.task_id) {
      throw new ProviderError(
        `dashscope submit returned no task_id: ${response.message ?? 'unknown'}`,
        'dashscope',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: out.task_id,
      requestId: response.request_id,
    };
  }

  // ===========================================================================
  // poll
  // ===========================================================================

  async poll(
    _modelKey: string,
    providerTaskId: string,
    ctx?: ProviderContext,
  ): Promise<PollResult> {
    try {
      const response = await this.http.get<DashScopePollResponse>(
        `/tasks/${encodeURIComponent(providerTaskId)}`,
        { userId: ctx?.userId },
      );
      const output = response.output ?? {};
      const status = (output.task_status ?? 'UNKNOWN').toUpperCase();
      switch (status) {
        case 'PENDING':
          return { status: 'pending', providerTaskId };
        case 'RUNNING':
          return { status: 'processing', providerTaskId };
        case 'SUCCEEDED': {
          const images = this.extractImages(output);
          if (images.length === 0) {
            return {
              status: 'failed',
              providerTaskId,
              error: 'DashScope reported success but returned no images',
              code: 'NO_OUTPUT',
            };
          }
          const result: GenerationOutput = {
            images: images.map((url) => ({ url, contentType: 'image/png' })),
            meta: {
              request_id: response.request_id,
              usage: response.usage,
              submit_time: output.submit_time,
              end_time: output.end_time,
            },
          };
          return { status: 'succeeded', providerTaskId, result };
        }
        case 'FAILED':
        case 'CANCELED':
        case 'UNKNOWN':
        default:
          return {
            status: 'failed',
            providerTaskId,
            error:
              output.message ??
              response.message ??
              `dashscope task ${status.toLowerCase()}`,
            code: output.code ?? response.code ?? status,
          };
      }
    } catch (err) {
      if (err instanceof ProviderError) {
        // 4xx (e.g. task id expired) — mark failed
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return {
            status: 'failed',
            providerTaskId,
            error: err.message,
            code: err.code,
          };
        }
        // 5xx / network — let executor retry
        this.logger.warn(
          `dashscope poll transient error for ${providerTaskId}: ${err.message}`,
        );
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(
        `dashscope poll unexpected error for ${providerTaskId}: ${(err as Error).message}`,
      );
      return { status: 'pending', providerTaskId };
    }
  }

  // ===========================================================================
  // helpers
  // ===========================================================================

  private isZImage(modelKey: string): boolean {
    return modelKey.startsWith('z-image');
  }

  private isQwenMultimodal(modelKey: string): boolean {
    return modelKey.startsWith('qwen-image');
  }

  private requirePrompt(params: Record<string, unknown>): string {
    const p = params.prompt;
    if (typeof p !== 'string' || !p.trim()) {
      throw new ProviderError(
        'prompt is required for image generation',
        'dashscope',
        'MISSING_PROMPT',
        false,
      );
    }
    return p;
  }

  private asStringArray(v: unknown): string[] {
    if (!v) return [];
    if (Array.isArray(v)) {
      return v.filter((x): x is string => typeof x === 'string');
    }
    if (typeof v === 'string') return [v];
    return [];
  }

  private buildParameters(
    params: Record<string, unknown>,
    defaults: { size?: string; n?: number; prompt_extend?: boolean; watermark?: boolean },
  ): DashScopeImageParameters {
    const out: DashScopeImageParameters = {};
    if (typeof params.size === 'string') {
      out.size = params.size;
    } else if (defaults.size) {
      out.size = defaults.size;
    }
    out.n = typeof params.n === 'number' ? params.n : defaults.n ?? 1;
    if (typeof params.watermark === 'boolean') {
      out.watermark = params.watermark;
    } else if (defaults.watermark !== undefined) {
      out.watermark = defaults.watermark;
    }
    if (typeof params.seed === 'number') out.seed = params.seed;
    if (typeof params.negative_prompt === 'string') {
      out.negative_prompt = params.negative_prompt;
    }
    if (typeof params.prompt_extend === 'boolean') {
      out.prompt_extend = params.prompt_extend;
    } else if (defaults.prompt_extend !== undefined) {
      out.prompt_extend = defaults.prompt_extend;
    }
    // wan2.7-image-pro — reasoning effort ('low' | 'medium' | 'high').
    if (typeof params.thinking_mode === 'string') {
      out.thinking_mode = params.thinking_mode;
    }
    // wan2.7-image-pro — chain-of-thought image generation.
    if (typeof params.enable_sequential === 'boolean') {
      out.enable_sequential = params.enable_sequential;
    }
    return out;
  }

  private extractImages(
    output: { choices?: unknown; results?: Array<{ url?: string }> } | undefined,
  ): string[] {
    if (!output) return [];
    const urls: string[] = [];
    // Modern endpoint: choices[*].message.content[*].image
    // Some model responses include `{ type: 'image', image: '...' }`, but
    // qwen-image-2.0* and z-image* return just `{ image: '...' }` with no
    // `type` discriminator. We accept any object with a string `image`
    // field — text-only items won't have one.
    if (Array.isArray(output.choices)) {
      for (const choice of output.choices) {
        const c = choice as { message?: { content?: unknown } };
        const content = c.message?.content;
        if (!Array.isArray(content)) continue;
        for (const item of content) {
          if (!item || typeof item !== 'object') continue;
          const img = (item as { image?: unknown }).image;
          if (typeof img === 'string' && img) {
            urls.push(img);
          }
        }
      }
    }
    // Legacy endpoint: results[*].url
    if (urls.length === 0 && Array.isArray(output.results)) {
      for (const r of output.results) {
        if (typeof r.url === 'string') urls.push(r.url);
      }
    }
    return urls;
  }
}

// Unused but kept exported so the consumer can read usage shapes.
export type { DashScopeUsage };
