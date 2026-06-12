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
  ModelScopeImageRequest,
  ModelScopePollResponse,
  ModelScopeSubmitResponse,
} from './modelscope.types';

/**
 * ModelScopeImageService — async image generation via ModelScope inference API.
 *
 * Models: qwen-image, qwen-image-edit, flux-dev, z-image-turbo, awportrait-z
 * Uses X-ModelScope-Async-Mode header for async task submission.
 *
 * Flow: POST /images/generations → task_id → GET /tasks/{id} → result
 */
@Injectable()
@AiProvider()
export class ModelScopeImageService implements Provider {
  readonly id = 'modelscope' as const;
  readonly kinds = ['image'] as const;
  private readonly logger = new Logger(ModelScopeImageService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set([
    'qwen-image',
    'qwen-image-edit',
    'flux-dev',
    'z-image-turbo',
    'awportrait-z',
  ]);

  constructor(private readonly http: ModelScopeHttp) {}

  supports(modelKey: string): boolean {
    return ModelScopeImageService.MODEL_KEYS.has(modelKey);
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

    const body: ModelScopeImageRequest = { model: modelKey, prompt };

    if (typeof params.negative_prompt === 'string') body.negative_prompt = params.negative_prompt;
    if (typeof params.size === 'string') body.size = params.size;
    if (typeof params.seed === 'number') body.seed = params.seed;
    if (typeof params.steps === 'number') body.steps = params.steps;
    if (typeof params.guidance === 'number') body.guidance = params.guidance;

    // Reference image
    const imageInputs = Array.isArray(params.image_inputs) ? params.image_inputs : [];
    if (imageInputs.length > 0 && typeof imageInputs[0] === 'string') {
      body.image_url = imageInputs[0];
    }

    // LoRA support
    if (Array.isArray(params.loras)) {
      body.loras = params.loras;
    } else if (typeof params.lora_model === 'string') {
      const entry: { model: string; strength?: number } = { model: params.lora_model };
      if (typeof params.lora_strength === 'number') entry.strength = params.lora_strength;
      body.loras = [entry];
    }

    const response = await this.http.post<ModelScopeSubmitResponse>(
      '/images/generations',
      body,
      { headers: { 'X-ModelScope-Async-Mode': 'true' }, userId: ctx?.userId },
    );

    const taskId = response.task_id;
    if (!taskId) {
      throw new ProviderError(
        `ModelScope image: no task_id returned (${response.message ?? 'unknown'})`,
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
          headers: { 'X-ModelScope-Task-Type': 'image_generation' },
          userId: ctx?.userId,
        },
      );

      const status = response.task_status ?? 'PENDING';

      if (status === 'SUCCEED') {
        const urls = response.output_images ?? [];
        const images = urls.filter(Boolean).map((url) => ({ url, contentType: 'image/png' }));

        if (images.length === 0) {
          return {
            status: 'failed',
            providerTaskId,
            error: 'ModelScope image succeeded but no images returned',
            code: 'NO_OUTPUT',
          };
        }

        const result: GenerationOutput = {
          images,
          meta: { prompt: response.output?.prompt },
        };
        return { status: 'succeeded', providerTaskId, result };
      }

      if (status === 'FAILED') {
        return {
          status: 'failed',
          providerTaskId,
          error: response.message ?? 'ModelScope image task failed',
          code: 'TASK_FAILED',
        };
      }

      return { status: status === 'RUNNING' ? 'processing' : 'pending', providerTaskId };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`modelscope image poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(`modelscope image poll unexpected error for ${providerTaskId}: ${(err as Error).message}`);
      return { status: 'pending', providerTaskId };
    }
  }
}
