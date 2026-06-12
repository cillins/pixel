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
import { VolcengineHttp } from './volcengine.http';
import { VolcengineImageRequest, VolcengineImageResponse } from './volcengine.types';

/**
 * VolcengineImageService — synchronous image generation via VolcEngine Ark.
 *
 * Model: doubao-seedream-4.5 (variants: t2i, i2i)
 * Minimum pixel requirement: 3,686,400 (e.g. 1920x1920).
 * Uses OpenAI-compatible /images/generations endpoint.
 */
@Injectable()
@AiProvider()
export class VolcengineImageService implements Provider {
  readonly id = 'volcengine' as const;
  readonly kinds = ['image'] as const;
  private readonly logger = new Logger(VolcengineImageService.name);

  private static readonly MODEL_PREFIXES = ['doubao-seedream'];

  constructor(private readonly http: VolcengineHttp) {}

  supports(modelKey: string): boolean {
    return VolcengineImageService.MODEL_PREFIXES.some((p) => modelKey.startsWith(p));
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required', 'volcengine', 'MISSING_PROMPT', false);
    }

    const body: VolcengineImageRequest = {
      model: modelKey,
      prompt,
    };

    // Size: Volcengine requires minimum 3,686,400 pixels
    if (typeof params.size === 'string') {
      let sizeStr = params.size.replace('*', 'x');
      try {
        const [w, h] = sizeStr.split('x').map(Number);
        if (w * h < 3686400) {
          this.logger.warn(`Size ${sizeStr} below minimum, using 2048x2048`);
          sizeStr = '2048x2048';
        }
      } catch {
        sizeStr = '2048x2048';
      }
      body.size = sizeStr;
    }

    if (typeof params.n === 'number' && params.n > 1) {
      body.sequential_image_generation = 'auto';
      body.sequential_image_generation_options = { max_images: Math.min(params.n, 15) };
    }

    if (typeof params.seed === 'number') body.seed = params.seed;
    if (typeof params.negative_prompt === 'string') body.negative_prompt = params.negative_prompt;
    body.watermark = params.watermark === true;

    // Reference images
    const imageInputs = Array.isArray(params.image_inputs) ? params.image_inputs : [];
    if (imageInputs.length === 1 && typeof imageInputs[0] === 'string') {
      body.image = imageInputs[0];
    } else if (imageInputs.length > 1) {
      body.image = imageInputs.filter((u: unknown) => typeof u === 'string');
    }

    const response = await this.http.post<VolcengineImageResponse>(
      '/images/generations',
      body,
      { timeoutMs: 120_000, userId: ctx?.userId },
    );

    const data = response.data ?? [];
    const images: Array<{ url: string; contentType?: string }> = [];

    for (const item of data) {
      if (item.url) images.push({ url: item.url, contentType: 'image/png' });
    }

    if (images.length === 0) {
      throw new ProviderError('VolcEngine image: no images returned', 'volcengine', 'NO_OUTPUT', false);
    }

    const result: GenerationOutput = { images };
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
      error: 'VolcEngine image is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }
}
