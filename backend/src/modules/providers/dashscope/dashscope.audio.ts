import { randomUUID } from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { AiProvider } from '../ai-provider.decorator';
import { ProviderError } from '../../../common/http/axios-client.factory';
import {
  GenerationOutput,
  PollResult,
  Provider,
  ProviderContext,
  SubmitResult,
} from '../types';
import { DashScopeHttp } from './dashscope.http';
import {
  DashScopeAudioRequest,
  DashScopeAudioResponse,
} from './dashscope.types';

/**
 * DashscopeAudioService — Qwen3-TTS-Flash text-to-speech via DashScope.
 *
 * CosyVoice (`cosyvoice-v3-plus`) uses DashScope's WebSocket SDK and is
 * deferred to Phase 4c. This service covers the HTTP path only.
 *
 * The TTS endpoint is **synchronous** — submit returns the audio URL in
 * the response, so we set `SubmitResult.immediate` and skip polling.
 *
 * API: POST /services/aigc/multimodal-generation/generation
 *   (no `X-DashScope-Async: enable` — async would return a task_id we don't
 *    want)
 */
@Injectable()
@AiProvider()
export class DashscopeAudioService implements Provider {
  readonly id = 'dashscope' as const;
  readonly kinds = ['audio'] as const;

  private readonly logger = new Logger(DashscopeAudioService.name);

  /** Models this service owns. `qwen*` covers any future Qwen audio model. */
  private static readonly MODEL_PREFIXES = ['qwen3-tts', 'qwen-tts'];

  constructor(private readonly http: DashScopeHttp) {}

  supports(modelKey: string): boolean {
    return DashscopeAudioService.MODEL_PREFIXES.some((p) =>
      modelKey.startsWith(p),
    );
  }

  // ===========================================================================
  // submit (sync — never returns a task id)
  // ===========================================================================

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const text = this.requireText(params);
    const voice =
      this.asStringOrUndefined(params.voice) ?? 'Cherry';
    const languageType =
      this.asStringOrUndefined(params.language_type) ?? 'Auto';

    const body: DashScopeAudioRequest = {
      model: modelKey,
      input: { text, voice, language_type: languageType },
    };

    const response = await this.http.post<DashScopeAudioResponse>(
      '/services/aigc/multimodal-generation/generation',
      body,
      { timeoutMs: 90_000, userId: ctx?.userId },
    );

    const url = this.extractAudioUrl(response);
    if (!url) {
      throw new ProviderError(
        `qwen3-tts returned no audio URL: ${response.message ?? 'unknown error'}`,
        'dashscope',
        response.code,
        false,
      );
    }

    const contentType = url.toLowerCase().includes('.wav')
      ? 'audio/wav'
      : 'audio/mpeg';

    const result: GenerationOutput = {
      audio: [{ url, contentType }],
      meta: { request_id: response.request_id, voice, language_type: languageType },
    };
    return {
      providerTaskId: `sync-${randomUUID()}`,
      requestId: response.request_id,
      immediate: result,
    };
  }

  /**
   * `poll` is only called if the executor falls through. TTS is fully sync
   * so this should be unreachable, but we keep the method to satisfy the
   * Provider interface — return `failed` defensively.
   */
  async poll(
    _modelKey: string,
    providerTaskId: string,
    _ctx?: ProviderContext,
  ): Promise<PollResult> {
    return {
      status: 'failed',
      providerTaskId,
      error: 'qwen3-tts is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }

  // ===========================================================================
  // helpers
  // ===========================================================================

  private requireText(params: Record<string, unknown>): string {
    const t = params.text;
    if (typeof t !== 'string' || !t.trim()) {
      throw new ProviderError(
        'text is required for audio generation',
        'dashscope',
        'MISSING_TEXT',
        false,
      );
    }
    return t;
  }

  private asStringOrUndefined(v: unknown): string | undefined {
    return typeof v === 'string' && v.length > 0 ? v : undefined;
  }

  private extractAudioUrl(response: DashScopeAudioResponse): string | null {
    const out = response.output;
    if (!out) return null;
    // Primary shape: `output.audio` may be a string URL or `{ url: string }`.
    const direct = out.audio;
    if (typeof direct === 'string' && direct) return direct;
    if (direct && typeof direct === 'object' && typeof direct.url === 'string') {
      return direct.url;
    }
    // Fallback shape: `output.choices[0].message.content[*].audio`.
    if (Array.isArray(out.choices)) {
      for (const choice of out.choices) {
        const content = choice.message?.content;
        if (!Array.isArray(content)) continue;
        for (const item of content) {
          const a = item.audio;
          if (typeof a === 'string' && a) return a;
          if (a && typeof a === 'object' && typeof a.url === 'string') return a.url;
        }
      }
    }
    return null;
  }
}
