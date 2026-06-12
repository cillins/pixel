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
  DashScopePollResponse,
  DashScopeSubmitResponse,
  DashScopeVideoInput,
  DashScopeVideoMediaItem,
  DashScopeVideoParameters,
  DashScopeVideoSubmitRequest,
} from './dashscope.types';

/**
 * DashscopeHappyHorseVideoService — HappyHorse 1.0 video model family.
 *
 * Mirrors the Python `HappyHorseVideoService`. Always uses the unified
 * `media[]` array format regardless of which sub-kind is in play, and
 * defaults `watermark: true` (vs. `false` for the Wan family).
 *
 * Variant resolution:
 *   - `video-edit*`     → v2v (videos + optional reference images)
 *   - has video_inputs  → r2v (images as reference_image, videos as reference_video)
 *   - has image_inputs  → i2v (first image as first_frame)
 *   - else              → t2v
 */
@Injectable()
@AiProvider()
export class DashscopeHappyHorseVideoService implements Provider {
  readonly id = 'dashscope' as const;
  readonly kinds = ['video'] as const;

  private readonly logger = new Logger(
    DashscopeHappyHorseVideoService.name,
  );

  private static readonly VARIANTS: Record<string, string> = {
    t2v: 'happyhorse-1.0-t2v',
    i2v: 'happyhorse-1.0-i2v',
    r2v: 'happyhorse-1.0-r2v',
    v2v: 'happyhorse-1.0-video-edit',
  };

  constructor(private readonly http: DashScopeHttp) {}

  supports(modelKey: string): boolean {
    return modelKey.startsWith('happyhorse');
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

    const imageInputs = this.asStringArray(params.image_inputs);
    const videoInputs = this.asStringArray(params.video_inputs);
    const isEditModel =
      modelKey.includes('video-edit') || modelKey.includes('videoedit');

    let kind: 't2v' | 'i2v' | 'r2v' | 'v2v';
    if (videoInputs.length > 0 && !isEditModel) {
      kind = 'r2v';
    } else if (videoInputs.length > 0 && isEditModel) {
      kind = 'v2v';
    } else if (imageInputs.length > 0) {
      kind = 'i2v';
    } else {
      kind = 't2v';
    }

    const actualModel =
      DashscopeHappyHorseVideoService.VARIANTS[kind] ?? modelKey;
    const { input, parameters } = this.buildRequest(kind, params);

    const body: DashScopeVideoSubmitRequest = {
      model: actualModel,
      input,
      parameters,
    };
    const response = await this.http.post<DashScopeSubmitResponse>(
      '/services/aigc/video-generation/video-synthesis',
      body,
      { headers: { 'X-DashScope-Async': 'enable' }, userId: ctx?.userId },
    );
    const out = response.output ?? {};
    if (!out.task_id) {
      throw new ProviderError(
        `happyhorse submit returned no task_id: ${response.message ?? 'unknown'}`,
        'dashscope',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: out.task_id,
      requestId: response.request_id,
      meta: { model: actualModel, kind },
    };
  }

  // ===========================================================================
  // poll — same shape as DashscopeVideoService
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
          const videos = this.extractVideos(output);
          if (videos.length === 0) {
            return {
              status: 'failed',
              providerTaskId,
              error: 'HappyHorse reported success but returned no video URL',
              code: 'NO_OUTPUT',
            };
          }
          const result: GenerationOutput = {
            videos: videos.map((url) => ({ url, contentType: 'video/mp4' })),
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
              `happyhorse task ${status.toLowerCase()}`,
            code: output.code ?? response.code ?? status,
          };
      }
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return {
            status: 'failed',
            providerTaskId,
            error: err.message,
            code: err.code,
          };
        }
        this.logger.warn(
          `happyhorse poll transient error for ${providerTaskId}: ${err.message}`,
        );
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(
        `happyhorse poll unexpected error for ${providerTaskId}: ${(err as Error).message}`,
      );
      return { status: 'pending', providerTaskId };
    }
  }

  // ===========================================================================
  // internals
  // ===========================================================================

  private buildRequest(
    kind: 't2v' | 'i2v' | 'r2v' | 'v2v',
    params: Record<string, unknown>,
  ): { input: DashScopeVideoInput; parameters: DashScopeVideoParameters } {
    const prompt = this.requirePrompt(params);
    const imageInputs = this.asStringArray(params.image_inputs);
    const videoInputs = this.asStringArray(params.video_inputs);

    const media: DashScopeVideoMediaItem[] = [];
    if (kind === 'v2v') {
      for (const v of videoInputs) media.push({ type: 'video', url: v });
      for (const img of imageInputs.slice(0, 5)) {
        media.push({ type: 'reference_image', url: img });
      }
    } else if (kind === 'r2v') {
      for (const img of imageInputs.slice(0, 9)) {
        media.push({ type: 'reference_image', url: img });
      }
      for (const v of videoInputs.slice(0, 3)) {
        media.push({ type: 'reference_video', url: v });
      }
    } else if (kind === 'i2v' && imageInputs.length > 0) {
      media.push({ type: 'first_frame', url: imageInputs[0] });
    }

    const input: DashScopeVideoInput = { prompt };
    if (media.length > 0) input.media = media;

    const parameters: DashScopeVideoParameters = {};
    if (typeof params.resolution === 'string') {
      parameters.resolution = params.resolution;
    }
    if (typeof params.aspect_ratio === 'string') {
      parameters.ratio = params.aspect_ratio;
    }
    if (typeof params.duration === 'number') {
      parameters.duration = params.duration;
    } else {
      parameters.duration = 5;
    }
    parameters.watermark =
      typeof params.watermark === 'boolean' ? params.watermark : true;
    if (typeof params.seed === 'number') parameters.seed = params.seed;
    if (kind === 'v2v') {
      parameters.audio_setting =
        this.asStringOrUndefined(params.audio_setting) ?? 'auto';
    }
    return { input, parameters };
  }

  private requirePrompt(params: Record<string, unknown>): string {
    const p = params.prompt;
    if (typeof p !== 'string' || !p.trim()) {
      throw new ProviderError(
        'prompt is required for video generation',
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

  private asStringOrUndefined(v: unknown): string | undefined {
    return typeof v === 'string' && v.length > 0 ? v : undefined;
  }

  private extractVideos(
    output: {
      video_url?: string;
      choices?: Array<{
        message?: { content?: Array<{ video?: string }> };
      }>;
    },
  ): string[] {
    const urls: string[] = [];
    if (typeof output.video_url === 'string' && output.video_url) {
      urls.push(output.video_url);
    }
    if (urls.length === 0 && Array.isArray(output.choices)) {
      for (const choice of output.choices) {
        const content = choice.message?.content;
        if (!Array.isArray(content)) continue;
        for (const item of content) {
          if (typeof item.video === 'string' && item.video) {
            urls.push(item.video);
          }
        }
      }
    }
    return urls;
  }
}
