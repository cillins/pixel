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
import { MiniMaxHttp } from './minimax.http';
import { MiniMaxImageResponse, MiniMaxImageSubmitRequest } from './minimax.types';

/**
 * MiniMaxImageService — synchronous image generation via MiniMax.
 *
 * Models: image-01, image-01-live
 * Supports text-to-image and image-to-image (subject_reference).
 *
 * The API is synchronous — we use SubmitResult.immediate.
 */
@Injectable()
@AiProvider()
export class MiniMaxImageService implements Provider {
  readonly id = 'minimax' as const;
  readonly kinds = ['image'] as const;
  private readonly logger = new Logger(MiniMaxImageService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set([
    'image-01',
    'image-01-live',
  ]);

  constructor(private readonly http: MiniMaxHttp) {}

  supports(modelKey: string): boolean {
    return MiniMaxImageService.MODEL_KEYS.has(modelKey);
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required', 'minimax', 'MISSING_PROMPT', false);
    }

    const body: MiniMaxImageSubmitRequest = {
      model: modelKey,
      prompt,
      n: typeof params.n === 'number' ? params.n : 1,
      response_format: 'url',
      prompt_optimizer: params.prompt_optimizer === true,
      aigc_watermark: params.aigc_watermark === true,
    };

    // Aspect ratio
    if (typeof params.aspect_ratio === 'string') {
      body.aspect_ratio = params.aspect_ratio;
    } else {
      body.aspect_ratio = '1:1';
    }

    // Width/Height (only for image-01)
    if (modelKey === 'image-01') {
      if (typeof params.width === 'number' && typeof params.height === 'number') {
        body.width = params.width;
        body.height = params.height;
      }
    }

    // Seed
    if (typeof params.seed === 'number') {
      body.seed = params.seed;
    }

    // Style (only for image-01-live)
    if (modelKey === 'image-01-live' && params.style) {
      if (typeof params.style === 'object') {
        body.style = params.style as { style_type?: string; style_weight?: number };
      } else if (typeof params.style === 'string') {
        body.style = { style_type: params.style, style_weight: 0.8 };
      }
    }

    // Image-to-image (subject_reference)
    const imageInputs = Array.isArray(params.image_inputs) ? params.image_inputs : [];
    if (imageInputs.length > 0) {
      const refType = typeof params.ref_image_type === 'string' ? params.ref_image_type : 'character';
      body.subject_reference = imageInputs
        .filter((u: unknown) => typeof u === 'string')
        .map((url: string) => ({ type: refType, image_file: url }));
    }

    const response = await this.http.post<MiniMaxImageResponse>(
      '/image_generation',
      body,
      { timeoutMs: 120_000, userId: ctx?.userId },
    );

    this.http.ensureSuccess(response, 'image generation');

    const imageData = response.data;
    const imageUrls = imageData?.image_urls ?? [];
    const imageBase64 = imageData?.image_base64 ?? [];

    const images: Array<{ url: string; contentType?: string }> = [];

    for (const url of imageUrls) {
      if (url) images.push({ url, contentType: 'image/png' });
    }

    if (images.length === 0 && imageBase64.length > 0) {
      // Base64 fallback — wrap as data URLs
      for (const b64 of imageBase64) {
        if (b64) images.push({ url: `data:image/png;base64,${b64}`, contentType: 'image/png' });
      }
    }

    if (images.length === 0) {
      throw new ProviderError(
        'MiniMax image: no images returned',
        'minimax',
        'NO_OUTPUT',
        false,
      );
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
      error: 'MiniMax image is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }
}
