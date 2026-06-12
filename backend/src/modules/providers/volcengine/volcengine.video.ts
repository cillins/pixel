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
import {
  VolcengineVideoContentItem,
  VolcengineVideoPollResponse,
  VolcengineVideoRequest,
  VolcengineVideoSubmitResponse,
} from './volcengine.types';

/**
 * VolcengineVideoService — async video generation via VolcEngine Ark (Doubao Seedance).
 *
 * Models: doubao-seedance-1.5-pro, 1.0-pro, 1.0-pro-fast
 * Supports T2V, I2V (first/last frame), KF2V.
 *
 * Flow: POST /contents/generations/tasks → task_id → GET /tasks/{id} → result
 * Parameters are appended as command flags to the prompt (--rt, --dur, etc.)
 */
@Injectable()
@AiProvider()
export class VolcengineVideoService implements Provider {
  readonly id = 'volcengine' as const;
  readonly kinds = ['video'] as const;
  private readonly logger = new Logger(VolcengineVideoService.name);

  private static readonly MODEL_PREFIXES = ['doubao-seedance'];

  constructor(private readonly http: VolcengineHttp) {}

  supports(modelKey: string): boolean {
    return VolcengineVideoService.MODEL_PREFIXES.some((p) => modelKey.startsWith(p));
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';

    // Build content array
    const content: VolcengineVideoContentItem[] = [];
    let textContent = prompt;

    // Append command flags to text prompt
    const flags: string[] = [];
    if (typeof params.aspect_ratio === 'string') flags.push(`--rt ${params.aspect_ratio}`);
    if (typeof params.resolution === 'string') flags.push(`--rs ${params.resolution}`);
    if (typeof params.duration === 'number') flags.push(`--dur ${params.duration}`);
    if (typeof params.fps === 'number') flags.push(`--fps ${params.fps}`);
    flags.push('--wm false');
    if (flags.length > 0) textContent = `${textContent} ${flags.join(' ')}`;

    content.push({ type: 'text', text: textContent });

    // Image inputs
    const imageInputs = Array.isArray(params.image_inputs) ? params.image_inputs : [];
    if (imageInputs.length >= 1 && typeof imageInputs[0] === 'string') {
      content.push({
        type: 'image_url',
        image_url: { url: imageInputs[0] },
        role: 'first_frame',
      });
    }
    if (imageInputs.length >= 2 && typeof imageInputs[1] === 'string') {
      content.push({
        type: 'image_url',
        image_url: { url: imageInputs[1] },
        role: 'last_frame',
      });
    }

    const body: VolcengineVideoRequest = {
      model: modelKey,
      content,
    };

    if (typeof params.generate_audio === 'boolean') {
      body.generate_audio = params.generate_audio;
    }

    const response = await this.http.post<VolcengineVideoSubmitResponse>(
      '/contents/generations/tasks',
      body,
      { timeoutMs: 60_000, userId: ctx?.userId },
    );

    const taskId = response.id;
    if (!taskId) {
      throw new ProviderError(
        `VolcEngine video: no task_id returned${response.error ? ` (${response.error.code}: ${response.error.message})` : ''}`,
        'volcengine',
        response.error?.code ?? 'NO_TASK_ID',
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
      const response = await this.http.get<VolcengineVideoPollResponse>(
        `/contents/generations/tasks/${encodeURIComponent(providerTaskId)}`,
        { userId: ctx?.userId },
      );

      const status = (response.status ?? 'unknown').toLowerCase();
      const statusMap: Record<string, 'pending' | 'processing' | 'succeeded' | 'failed'> = {
        queued: 'pending',
        running: 'processing',
        succeeded: 'succeeded',
        failed: 'failed',
        cancelled: 'failed',
        expired: 'failed',
      };

      const mapped = statusMap[status] ?? 'pending';

      if (mapped === 'succeeded') {
        const videoUrl = response.content?.video_url;
        if (!videoUrl) {
          return {
            status: 'failed',
            providerTaskId,
            error: 'VolcEngine video succeeded but no video URL returned',
            code: 'NO_OUTPUT',
          };
        }
        const result: GenerationOutput = {
          videos: [{ url: videoUrl, contentType: 'video/mp4' }],
        };
        return { status: 'succeeded', providerTaskId, result };
      }

      if (mapped === 'failed') {
        const err = response.error;
        return {
          status: 'failed',
          providerTaskId,
          error: err ? `${err.code}: ${err.message}` : `VolcEngine video task ${status}`,
          code: err?.code ?? status,
        };
      }

      return { status: mapped, providerTaskId };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`volcengine video poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(`volcengine video poll unexpected error for ${providerTaskId}: ${(err as Error).message}`);
      return { status: 'pending', providerTaskId };
    }
  }
}
