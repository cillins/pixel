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
 * DashscopeVideoService — covers all DashScope Wan video models in one class.
 * Mirrors the Python backend's `WanVideoService` exactly.
 *
 * Routing:
 *   - `wan2.2-*`     → variants {t2v, i2v, kf2v}; kf2v uses
 *                      `image2video/video-synthesis`, others use
 *                      `video-generation/video-synthesis`
 *   - `wan2.5-*`     → variants {t2v, i2v}
 *   - `wan2.6-video` / `wan2.6-video-flash`
 *                    → variants {t2v, i2v[, -flash], r2v[, -flash]};
 *                      r2v uses `reference_urls` flat shape
 *   - `wan2.7-*`     → variants {t2v, i2v, r2v, v2v}; uses unified
 *                      `media[]` array; takes `resolution` + `ratio`,
 *                      not pixel `size`
 *
 * All variants use the `X-DashScope-Async: enable` header for submit and
 * `GET /tasks/{id}` for polling.
 */
@Injectable()
@AiProvider()
export class DashscopeVideoService implements Provider {
  readonly id = 'dashscope' as const;
  readonly kinds = ['video'] as const;

  private readonly logger = new Logger(DashscopeVideoService.name);

  /**
   * Variant table. Keys are the *base* model name as exposed in the API
   * (e.g. `wan2.6-video`). The value is the per-sub-kind model name that
   * DashScope expects. Mirrors the JSON config in the Python backend.
   */
  private static readonly VARIANTS: Record<string, Record<string, string>> = {
    'wan2.2-video': {
      t2v: 'wan2.2-t2v-plus',
      i2v: 'wan2.2-i2v-flash',
      kf2v: 'wan2.2-kf2v-flash',
    },
    'wan2.5-video': {
      t2v: 'wan2.5-t2v-preview',
      i2v: 'wan2.5-i2v-preview',
    },
    'wan2.6-video': {
      t2v: 'wan2.6-t2v',
      i2v: 'wan2.6-i2v',
      r2v: 'wan2.6-r2v',
    },
    'wan2.6-video-flash': {
      t2v: 'wan2.6-t2v',
      i2v: 'wan2.6-i2v-flash',
      r2v: 'wan2.6-r2v-flash',
    },
    'wan2.7-video': {
      t2v: 'wan2.7-t2v-2026-04-25',
      i2v: 'wan2.7-i2v-2026-04-25',
      r2v: 'wan2.7-r2v',
      v2v: 'wan2.7-videoedit',
    },
  };

  /**
   * Resolution → W*H lookup for older models. Mirrors the `resolutions` map
   * in `video.json` for the wan 2.2 / 2.5 / 2.6 families. wan 2.7 takes
   * `resolution` + `ratio` directly and doesn't need a size lookup.
   */
  private static readonly RESOLUTION_TO_SIZE: Record<
    string,
    Record<string, string>
  > = {
    '720P': {
      '16:9': '1280*720',
      '9:16': '720*1280',
      '1:1': '1280*1280',
      '4:3': '1280*960',
      '3:4': '960*1280',
    },
    '1080P': {
      '16:9': '1920*1080',
      '9:16': '1080*1920',
      '1:1': '1920*1920',
      '4:3': '1920*1440',
      '3:4': '1440*1920',
    },
  };

  constructor(private readonly http: DashScopeHttp) {}

  supports(modelKey: string): boolean {
    return Object.prototype.hasOwnProperty.call(
      DashscopeVideoService.VARIANTS,
      modelKey,
    );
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

    const variants = DashscopeVideoService.VARIANTS[modelKey];
    const { actualModel, endpoint, kind } = this.resolveVariant(
      modelKey,
      variants,
      params,
    );
    const { input, parameters } = this.buildRequest(modelKey, kind, actualModel, params);

    const body: DashScopeVideoSubmitRequest = {
      model: actualModel,
      input,
      parameters,
    };
    const response = await this.http.post<DashScopeSubmitResponse>(
      endpoint,
      body,
      { headers: { 'X-DashScope-Async': 'enable' }, userId: ctx?.userId },
    );
    const out = response.output ?? {};
    if (!out.task_id) {
      throw new ProviderError(
        `dashscope video submit returned no task_id: ${response.message ?? 'unknown'}`,
        'dashscope',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: out.task_id,
      requestId: response.request_id,
      meta: { endpoint, model: actualModel, kind },
    };
  }

  // ===========================================================================
  // poll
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
              error: 'DashScope reported success but returned no video URL',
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
              `dashscope task ${status.toLowerCase()}`,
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
          `dashscope video poll transient error for ${providerTaskId}: ${err.message}`,
        );
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(
        `dashscope video poll unexpected error for ${providerTaskId}: ${(err as Error).message}`,
      );
      return { status: 'pending', providerTaskId };
    }
  }

  // ===========================================================================
  // internals
  // ===========================================================================

  private resolveVariant(
    modelKey: string,
    variants: Record<string, string>,
    params: Record<string, unknown>,
  ): {
    actualModel: string;
    endpoint: string;
    kind: 't2v' | 'i2v' | 'r2v' | 'v2v' | 'kf2v';
  } {
    const imageInputs = this.asStringArray(params.image_inputs);
    const videoInputs = this.asStringArray(params.video_inputs);
    const hasLastFrame = imageInputs.length > 1;
    const isEditModel =
      modelKey.includes('videoedit') || modelKey.includes('video-edit');

    let kind: 't2v' | 'i2v' | 'r2v' | 'v2v' | 'kf2v';
    if (videoInputs.length > 0 && !isEditModel) {
      kind = 'r2v';
    } else if (videoInputs.length > 0 && isEditModel) {
      kind = 'v2v';
    } else if (hasLastFrame) {
      kind = 'kf2v';
    } else if (imageInputs.length > 0) {
      kind = 'i2v';
    } else {
      kind = 't2v';
    }

    const actualModel = variants[kind] ?? variants['t2v'] ?? modelKey;
    const endpoint = this.endpointFor(modelKey, kind);
    return { actualModel, endpoint, kind };
  }

  private endpointFor(modelKey: string, kind: 'kf2v' | string): string {
    // KF2V lives under image2video; everything else under video-generation.
    if (kind === 'kf2v') {
      return '/services/aigc/image2video/video-synthesis';
    }
    return '/services/aigc/video-generation/video-synthesis';
  }

  private buildRequest(
    modelKey: string,
    kind: 't2v' | 'i2v' | 'r2v' | 'v2v' | 'kf2v',
    actualModel: string,
    params: Record<string, unknown>,
  ): { input: DashScopeVideoInput; parameters: DashScopeVideoParameters } {
    const prompt = this.requirePrompt(params);
    const imageInputs = this.asStringArray(params.image_inputs);
    const videoInputs = this.asStringArray(params.video_inputs);
    const audioUrl = this.asStringOrUndefined(params.audio_url);
    const audioInputs = this.asStringArray(params.audio_inputs);
    const effectiveAudioUrl =
      audioUrl ?? (audioInputs.length > 0 ? audioInputs[0] : undefined);

    const input: DashScopeVideoInput = { prompt };
    if (typeof params.negative_prompt === 'string') {
      input.negative_prompt = params.negative_prompt;
    }
    if (effectiveAudioUrl) {
      input.audio_url = effectiveAudioUrl;
    }

    // 1. wan 2.7 — always media[] array.
    if (modelKey === 'wan2.7-video') {
      const media: DashScopeVideoMediaItem[] = [];
      if (kind === 'v2v') {
        for (const v of videoInputs) media.push({ type: 'video', url: v });
        for (const img of imageInputs.slice(0, 4)) {
          media.push({ type: 'reference_image', url: img });
        }
      } else if (kind === 'r2v') {
        for (const img of imageInputs.slice(0, 5)) {
          media.push({ type: 'reference_image', url: img });
        }
        for (const v of videoInputs.slice(0, 3)) {
          media.push({ type: 'reference_video', url: v });
        }
      } else if (imageInputs.length > 0) {
        media.push({ type: 'first_frame', url: imageInputs[0] });
      }
      if (media.length > 0) input.media = media;
    }
    // 2. wan 2.6 R2V — reference_urls flat list.
    else if (kind === 'r2v') {
      const referenceUrls: string[] = [];
      referenceUrls.push(...videoInputs, ...imageInputs);
      if (referenceUrls.length > 0) input.reference_urls = referenceUrls;
    }
    // 3. KF2V — first_frame_url / last_frame_url.
    else if (kind === 'kf2v') {
      if (imageInputs.length > 0) input.first_frame_url = imageInputs[0];
      if (imageInputs.length > 1) input.last_frame_url = imageInputs[1];
    }
    // 4. Standard T2V/I2V — img_url + reference_video_urls.
    else {
      if (videoInputs.length > 0) {
        input.reference_video_urls = videoInputs;
      }
      if (imageInputs.length > 0) {
        input.img_url = imageInputs[0];
      }
    }

    const parameters = this.buildParameters(modelKey, kind, actualModel, params);
    return { input, parameters };
  }

  private buildParameters(
    modelKey: string,
    kind: 't2v' | 'i2v' | 'r2v' | 'v2v' | 'kf2v',
    actualModel: string,
    params: Record<string, unknown>,
  ): DashScopeVideoParameters {
    const out: DashScopeVideoParameters = {};
    const isWan27 = modelKey === 'wan2.7-video';
    const isR2V = kind === 'r2v';

    if (isWan27) {
      if (typeof params.resolution === 'string') out.resolution = params.resolution;
      if (typeof params.aspect_ratio === 'string') out.ratio = params.aspect_ratio;
      if (typeof params.size === 'string') out.size = params.size;
    } else {
      const dimension = this.asStringOrUndefined(params.dimension);
      const explicitSize = this.asStringOrUndefined(params.size);
      const resolution = this.asStringOrUndefined(params.resolution);
      if (dimension) {
        out.size = dimension;
      } else if (explicitSize) {
        out.size = explicitSize;
      } else if (resolution) {
        out.size =
          DashscopeVideoService.RESOLUTION_TO_SIZE[resolution]?.['16:9'] ??
          '1920*1080';
      }
      if (resolution) out.resolution = resolution;
    }

    if (typeof params.duration === 'number') {
      out.duration = params.duration;
    } else {
      out.duration = 5;
    }
    if (typeof params.shot_type === 'string') out.shot_type = params.shot_type;
    if (typeof params.template === 'string') out.template = params.template;
    if (typeof params.enable_audio === 'boolean') {
      out.audio = params.enable_audio;
    } else if (isR2V) {
      // R2V defaults to audio on; pass through.
      out.audio = true;
    }
    if (isWan27 && kind === 'v2v') {
      out.audio_setting = this.asStringOrUndefined(params.audio_setting) ?? 'auto';
    }
    if (typeof params.seed === 'number') out.seed = params.seed;
    out.watermark = false;
    out.prompt_extend = false;

    // Allow unknown pass-through keys for forward-compat with new fields.
    void actualModel;
    return out;
  }

  // ----------------------------------------------------------------------------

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
