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
import { OpenAIHttp } from './openai.http';

/**
 * OpenAIAudioService — TTS via OpenAI /audio/speech (synchronous).
 *
 * Models: tts-1, tts-1-hd
 * Voices: alloy, echo, fable, onyx, nova, shimmer
 *
 * Returns audio binary as a URL. We use `immediate` to skip polling.
 */
@Injectable()
@AiProvider()
export class OpenAIAudioService implements Provider {
  readonly id = 'openai' as const;
  readonly kinds = ['audio'] as const;
  private readonly logger = new Logger(OpenAIAudioService.name);

  private static readonly MODEL_PREFIXES = ['tts-1', 'tts-'];

  constructor(private readonly http: OpenAIHttp) {}

  supports(modelKey: string): boolean {
    return OpenAIAudioService.MODEL_PREFIXES.some((p) => modelKey.startsWith(p));
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const text = typeof params.text === 'string' ? params.text.trim() : '';
    if (!text) {
      throw new ProviderError('text is required for audio generation', 'openai', 'MISSING_TEXT', false);
    }

    const voice = (typeof params.voice === 'string' ? params.voice : null) ?? 'alloy';
    const responseFormat = (typeof params.response_format === 'string' ? params.response_format : null) ?? 'mp3';
    const speed = typeof params.speed === 'number' ? params.speed : 1.0;

    const body = {
      model: modelKey,
      input: text,
      voice,
      response_format: responseFormat,
      speed,
    };

    // POST returns raw audio binary — we need to save it and get a URL
    const audioBuffer = await this.http.post<Buffer>(
      '/audio/speech',
      body,
      { timeoutMs: 120_000, userId: ctx?.userId, responseType: 'arraybuffer' },
    );

    // For now we return a data URL — the storage service will persist it later
    const base64 = Buffer.from(audioBuffer).toString('base64');
    const contentType = responseFormat === 'wav' ? 'audio/wav' : 'audio/mpeg';
    const dataUrl = `data:${contentType};base64,${base64}`;

    const result: GenerationOutput = {
      audio: [{ url: dataUrl, contentType }],
      meta: { voice, response_format: responseFormat },
    };
    return {
      providerTaskId: `sync-${randomUUID()}`,
      immediate: result,
    };
  }

  async poll(
    _modelKey: string,
    providerTaskId: string,
    _ctx?: ProviderContext,
  ): Promise<PollResult> {
    return {
      status: 'failed',
      providerTaskId,
      error: 'OpenAI audio is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }
}
