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
import {
  MiniMaxVideoPollResponse,
  MiniMaxVideoSubmitRequest,
  MiniMaxVideoSubmitResponse,
  MiniMaxFileRetrieveResponse,
} from './minimax.types';

/**
 * MiniMaxVideoService — async video generation via MiniMax Hailuo.
 *
 * Models: MiniMax-Hailuo-2.3, MiniMax-Hailuo-02, T2V-01-Director
 * Supports T2V and I2V (first/last frame).
 * Durations: 6s or 10s only.
 *
 * Flow: POST /video_generation → task_id → GET /query/video_generation → result
 */
@Injectable()
@AiProvider()
export class MiniMaxVideoService implements Provider {
  readonly id = 'minimax' as const;
  readonly kinds = ['video'] as const;
  private readonly logger = new Logger(MiniMaxVideoService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set([
    'MiniMax-Hailuo-2.3',
    'MiniMax-Hailuo-02',
    'T2V-01-Director',
  ]);

  constructor(private readonly http: MiniMaxHttp) {}

  supports(modelKey: string): boolean {
    return MiniMaxVideoService.MODEL_KEYS.has(modelKey);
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

    const body: MiniMaxVideoSubmitRequest = {
      model: modelKey,
      prompt,
      aigc_watermark: params.aigc_watermark === true,
      prompt_optimizer: params.prompt_optimizer === true,
    };

    // Image inputs: first_frame / last_frame
    const imageInputs = Array.isArray(params.image_inputs) ? params.image_inputs : [];
    if (imageInputs.length >= 1 && typeof imageInputs[0] === 'string') {
      body.first_frame_image = imageInputs[0];
    }
    if (imageInputs.length >= 2 && typeof imageInputs[1] === 'string') {
      body.last_frame_image = imageInputs[1];
    }

    // Duration: only 6 or 10
    if (typeof params.duration === 'number') {
      body.duration = params.duration <= 6 ? 6 : 10;
    }

    if (typeof params.resolution === 'string') {
      body.resolution = params.resolution.toUpperCase();
    }

    if (typeof params.fast_pretreatment === 'boolean') {
      body.fast_pretreatment = params.fast_pretreatment;
    }

    const response = await this.http.post<MiniMaxVideoSubmitResponse>(
      '/video_generation',
      body,
      { timeoutMs: 60_000, userId: ctx?.userId },
    );

    this.http.ensureSuccess(response, 'video submit');

    const taskId = this.http.extractTaskId(response as unknown as Record<string, unknown>);
    if (!taskId) {
      throw new ProviderError(
        'MiniMax video: no task_id in response',
        'minimax',
        'NO_TASK_ID',
        false,
      );
    }

    return { providerTaskId: taskId, meta: { model: modelKey } };
  }

  async poll(
    _modelKey: string,
    providerTaskId: string,
    ctx?: ProviderContext,
  ): Promise<PollResult> {
    try {
      const response = await this.http.get<MiniMaxVideoPollResponse>(
        '/query/video_generation',
        { userId: ctx?.userId },
      );

      this.http.ensureSuccess(response, 'video poll');

      const status = (response.status ?? 'unknown').toLowerCase();
      const statusMap: Record<string, 'pending' | 'processing' | 'succeeded' | 'failed'> = {
        preparing: 'pending',
        queueing: 'pending',
        queued: 'pending',
        processing: 'processing',
        running: 'processing',
        success: 'succeeded',
        succeeded: 'succeeded',
        completed: 'succeeded',
        fail: 'failed',
        failed: 'failed',
        error: 'failed',
      };

      const mapped = statusMap[status] ?? 'pending';

      if (mapped === 'succeeded') {
        const videoUrl = await this.resolveVideoUrl(response, ctx?.userId);
        if (!videoUrl) {
          return {
            status: 'failed',
            providerTaskId,
            error: 'MiniMax video succeeded but no URL returned',
            code: 'NO_OUTPUT',
          };
        }
        const result: GenerationOutput = {
          videos: [{ url: videoUrl, contentType: 'video/mp4' }],
        };
        return { status: 'succeeded', providerTaskId, result };
      }

      if (mapped === 'failed') {
        const error =
          response.error_message ??
          response.message ??
          response.base_resp?.status_msg ??
          'Unknown error';
        return { status: 'failed', providerTaskId, error, code: status };
      }

      return { status: mapped, providerTaskId };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`minimax video poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(`minimax video poll unexpected error for ${providerTaskId}: ${(err as Error).message}`);
      return { status: 'pending', providerTaskId };
    }
  }

  private async resolveVideoUrl(
    response: MiniMaxVideoPollResponse,
    userId?: string,
  ): Promise<string | null> {
    // Try file_id → /files/retrieve
    if (response.file_id) {
      try {
        const fileData = await this.http.get<MiniMaxFileRetrieveResponse>(
          '/files/retrieve',
          { userId },
        );
        this.http.ensureSuccess(fileData, 'file retrieve');
        const url = fileData.file?.download_url ?? fileData.download_url;
        if (url) return url;
      } catch (e) {
        this.logger.warn(`Failed to retrieve file URL for ${response.file_id}: ${(e as Error).message}`);
      }
    }
    // Fallback: direct URL fields
    return response.video_url ?? response.download_url ?? response.file?.download_url ?? null;
  }
}
