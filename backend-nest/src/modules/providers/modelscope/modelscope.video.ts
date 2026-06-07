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
import { ModelScopeHttp } from './modelscope.http';
import {
  ModelScopePollResponse,
  ModelScopeSubmitResponse,
  ModelScopeVideoRequest,
} from './modelscope.types';

/**
 * ModelScopeVideoService — async video generation via ModelScope.
 *
 * Flow: POST /videos/generations → task_id → GET /tasks/{id} → result
 */
@Injectable()
@AiProvider()
export class ModelScopeVideoService implements Provider {
  readonly id = 'modelscope' as const;
  readonly kinds = ['video'] as const;
  private readonly logger = new Logger(ModelScopeVideoService.name);

  private static readonly MODEL_PREFIXES = ['cogvideo', 'wanx-video', 'wan2'];

  constructor(private readonly http: ModelScopeHttp) {}

  supports(modelKey: string): boolean {
    return ModelScopeVideoService.MODEL_PREFIXES.some((p) => modelKey.startsWith(p));
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required', 'modelscope', 'MISSING_PROMPT', false);
    }

    const body: ModelScopeVideoRequest = { model: modelKey, prompt };

    if (typeof params.negative_prompt === 'string') body.negative_prompt = params.negative_prompt;
    if (typeof params.size === 'string') body.size = params.size;
    if (typeof params.steps === 'number') body.steps = params.steps;
    if (typeof params.guidance === 'number') body.guidance = params.guidance;
    if (Array.isArray(params.loras)) body.loras = params.loras;

    const response = await this.http.post<ModelScopeSubmitResponse>(
      '/videos/generations',
      body,
      { headers: { 'X-ModelScope-Async-Mode': 'true' }, userId: ctx?.userId },
    );

    const taskId = response.task_id;
    if (!taskId) {
      throw new ProviderError(
        `ModelScope video: no task_id returned (${response.message ?? 'unknown'})`,
        'modelscope',
        response.code ?? 'NO_TASK_ID',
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
      const response = await this.http.get<ModelScopePollResponse>(
        `/tasks/${encodeURIComponent(providerTaskId)}`,
        {
          headers: { 'X-ModelScope-Task-Type': 'video_generation' },
          userId: ctx?.userId,
        },
      );

      const status = response.task_status ?? 'PENDING';

      if (status === 'SUCCEED') {
        const urls: string[] = [];
        if (response.output_video) urls.push(response.output_video);
        if (Array.isArray(response.output_videos)) urls.push(...response.output_videos);

        const videos = urls.filter(Boolean).map((url) => ({ url, contentType: 'video/mp4' }));

        if (videos.length === 0) {
          return {
            status: 'failed',
            providerTaskId,
            error: 'ModelScope video succeeded but no video returned',
            code: 'NO_OUTPUT',
          };
        }

        const result: GenerationOutput = { videos, meta: { prompt: response.output?.prompt } };
        return { status: 'succeeded', providerTaskId, result };
      }

      if (status === 'FAILED') {
        return {
          status: 'failed',
          providerTaskId,
          error: response.message ?? 'ModelScope video task failed',
          code: 'TASK_FAILED',
        };
      }

      return { status: status === 'RUNNING' ? 'processing' : 'pending', providerTaskId };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`modelscope video poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(`modelscope video poll unexpected error for ${providerTaskId}: ${(err as Error).message}`);
      return { status: 'pending', providerTaskId };
    }
  }
}
