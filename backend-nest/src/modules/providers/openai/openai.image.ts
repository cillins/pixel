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
import { OpenAIImageRequest, OpenAIImageResponse } from './openai.types';

/**
 * OpenAIImageService — DALL-E 3 image generation (synchronous).
 *
 * Model: dall-e-3
 * Supports 1024x1024, 1792x1024, 1024x1792 sizes.
 */
@Injectable()
@AiProvider()
export class OpenAIImageService implements Provider {
  readonly id = 'openai' as const;
  readonly kinds = ['image'] as const;
  private readonly logger = new Logger(OpenAIImageService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set(['dall-e-3', 'dall-e-2']);

  constructor(private readonly http: OpenAIHttp) {}

  supports(modelKey: string): boolean {
    return OpenAIImageService.MODEL_KEYS.has(modelKey);
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required', 'openai', 'MISSING_PROMPT', false);
    }

    const body: OpenAIImageRequest = {
      model: modelKey,
      prompt,
      n: typeof params.n === 'number' ? params.n : 1,
      size: typeof params.size === 'string' ? params.size : '1024x1024',
      quality: typeof params.quality === 'string' ? params.quality : 'standard',
      style: typeof params.style === 'string' ? params.style : 'vivid',
      response_format: 'url',
    };

    const response = await this.http.post<OpenAIImageResponse>(
      '/images/generations',
      body,
      { timeoutMs: 120_000, userId: ctx?.userId },
    );

    const data = response.data ?? [];
    const images: Array<{ url: string; contentType?: string }> = [];

    for (const item of data) {
      if (item.url) {
        images.push({ url: item.url, contentType: 'image/png' });
      }
    }

    if (images.length === 0) {
      throw new ProviderError('OpenAI image: no images returned', 'openai', 'NO_OUTPUT', false);
    }

    const result: GenerationOutput = {
      images,
      meta: { revised_prompt: data[0]?.revised_prompt },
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
      error: 'OpenAI image is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }
}
