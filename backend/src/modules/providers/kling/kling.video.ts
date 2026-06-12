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
import { KlingHttp } from './kling.http';
import {
  KlingElement,
  KlingMediaItem,
  KlingMediaType,
  KlingMultiPrompt,
  KlingPollResponse,
  KlingSubmitResponse,
  KlingVideoInput,
  KlingVideoParameters,
  KlingVideoSubmitRequest,
} from './kling.types';

/**
 * KlingVideoService — Aliyun Bailian's Kling video models. Separate from
 * `DashscopeVideoService` because the API key (`KLING_API_KEY`) is
 * independent and the dispatch logic differs (multi-shot, element_list,
 * Kling-specific media types). The wire protocol is the DashScope
 * Bailian one — same endpoint, same async header, same `/tasks/{id}` poll.
 *
 * Supported public model keys:
 *   - `kling-v3-omni-video-generation`  (omni: t2v, i2v, refer, base/feature)
 *   - `kling-v3-video-generation`       (basic: t2v, i2v first/last)
 *
 * Caller passes an explicit `media[]` array with each item's `type`
 * spelled out — see the plan for the rationale.
 */
@Injectable()
@AiProvider()
export class KlingVideoService implements Provider {
  readonly id = 'kling' as const;
  readonly kinds = ['video'] as const;

  private readonly logger = new Logger(KlingVideoService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set([
    'kling-v3-omni-video-generation',
    'kling-v3-video-generation',
  ]);

  /** Bailian namespace prefix for the model name we send in the body. */
  private static readonly NAMESPACE = 'kling/';

  constructor(private readonly http: KlingHttp) {}

  supports(modelKey: string): boolean {
    return KlingVideoService.MODEL_KEYS.has(modelKey);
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

    const media = this.parseMedia(params.media);
    const { input, parameters } = this.buildRequest(modelKey, media, params);
    const kind = this.classifyKind(media);

    const body: KlingVideoSubmitRequest = {
      model: KlingVideoService.NAMESPACE + modelKey,
      input,
      parameters,
    };
    const response = await this.http.post<KlingSubmitResponse>(
      '/services/aigc/video-generation/video-synthesis',
      body,
      { headers: { 'X-DashScope-Async': 'enable' }, userId: ctx?.userId },
    );
    const out = response.output ?? {};
    if (!out.task_id) {
      throw new ProviderError(
        `kling submit returned no task_id: ${response.message ?? 'unknown'}`,
        'kling',
        response.code,
        false,
      );
    }
    return {
      providerTaskId: out.task_id,
      requestId: response.request_id,
      meta: { kind },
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
      const response = await this.http.get<KlingPollResponse>(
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
          const url = output.video_url ?? output.watermark_video_url;
          if (!url) {
            return {
              status: 'failed',
              providerTaskId,
              error: 'Kling reported success but returned no video URL',
              code: 'NO_OUTPUT',
            };
          }
          const result: GenerationOutput = {
            videos: [{ url, contentType: 'video/mp4' }],
            meta: {
              request_id: response.request_id,
              usage: response.usage,
              submit_time: output.submit_time,
              end_time: output.end_time,
              ...(output.watermark_video_url
                ? { watermark_video_url: output.watermark_video_url }
                : {}),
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
              `kling task ${status.toLowerCase()}`,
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
          `kling poll transient error for ${providerTaskId}: ${err.message}`,
        );
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(
        `kling poll unexpected error for ${providerTaskId}: ${(err as Error).message}`,
      );
      return { status: 'pending', providerTaskId };
    }
  }

  // ===========================================================================
  // internals
  // ===========================================================================

  private buildRequest(
    modelKey: string,
    media: KlingMediaItem[],
    params: Record<string, unknown>,
  ): { input: KlingVideoInput; parameters: KlingVideoParameters } {
    const multiShot = params.multi_shot === true;
    const shotType =
      params.shot_type === 'intelligence' || params.shot_type === 'customize'
        ? params.shot_type
        : undefined;
    const multiPrompt = this.parseMultiPrompt(params.multi_prompt);
    const elementList = this.parseElementList(params.element_list);

    if (multiShot && !shotType) {
      throw new ProviderError(
        'shot_type is required when multi_shot=true',
        'kling',
        'MISSING_SHOT_TYPE',
        false,
      );
    }
    if (shotType === 'customize' && multiPrompt.length === 0) {
      throw new ProviderError(
        'multi_prompt is required when shot_type=customize',
        'kling',
        'MISSING_MULTI_PROMPT',
        false,
      );
    }

    const hasPromptContent =
      shotType !== 'customize' && typeof params.prompt === 'string';
    if (!hasPromptContent && media.length === 0) {
      throw new ProviderError(
        'prompt or media is required for kling video generation',
        'kling',
        'MISSING_PROMPT',
        false,
      );
    }

    const input: KlingVideoInput = {};
    if (hasPromptContent) {
      input.prompt = (params.prompt as string).trim();
    }
    if (media.length > 0) input.media = media;
    if (multiShot) input.multi_shot = true;
    if (shotType) input.shot_type = shotType;
    if (multiPrompt.length > 0) input.multi_prompt = multiPrompt;
    if (elementList.length > 0) input.element_list = elementList;

    const parameters = this.buildParameters(modelKey, media, params);
    return { input, parameters };
  }

  private buildParameters(
    _modelKey: string,
    media: KlingMediaItem[],
    params: Record<string, unknown>,
  ): KlingVideoParameters {
    const out: KlingVideoParameters = {};

    if (params.mode === 'pro' || params.mode === 'std') {
      out.mode = params.mode;
    } else {
      out.mode = 'pro';
    }

    // aspect_ratio is auto-derived from the input media in i2v / base /
    // feature scenarios; only send it when the API expects the caller
    // to set it (t2v, refer).
    const needsExplicitAspect = this.needsExplicitAspectRatio(media);
    if (needsExplicitAspect) {
      if (
        params.aspect_ratio === '16:9' ||
        params.aspect_ratio === '9:16' ||
        params.aspect_ratio === '1:1'
      ) {
        out.aspect_ratio = params.aspect_ratio;
      } else {
        out.aspect_ratio = '16:9';
      }
    } else if (
      params.aspect_ratio === '16:9' ||
      params.aspect_ratio === '9:16' ||
      params.aspect_ratio === '1:1'
    ) {
      // Caller is free to override even when not required.
      out.aspect_ratio = params.aspect_ratio;
    }

    if (typeof params.duration === 'number') {
      out.duration = params.duration;
    } else {
      out.duration = 5;
    }

    if (typeof params.audio === 'boolean') {
      out.audio = params.audio;
    } else {
      out.audio = false;
    }
    // Bailian rejects `audio=true` when the input carries a base/feature
    // video. Caller is expected to know this; we just pass through.

    if (typeof params.watermark === 'boolean') {
      out.watermark = params.watermark;
    } else {
      out.watermark = false;
    }

    return out;
  }

  /**
   * The API requires `aspect_ratio` for t2v (no media) and refer-only
   * (no first_frame, no base/feature). For everything else the API
   * derives it from the input.
   */
  private needsExplicitAspectRatio(media: KlingMediaItem[]): boolean {
    if (media.length === 0) return true;
    const types = new Set(media.map((m) => m.type));
    // t2v — empty media is handled by the early branch.
    // Pure refer: only `refer` items (with or without element_list).
    if (types.size === 1 && types.has('refer')) return true;
    return false;
  }

  /**
   * Classify the sub-kind for `SubmitResult.meta.kind` observability.
   * Doesn't gate behaviour — the API validates combinations itself.
   */
  private classifyKind(media: KlingMediaItem[]):
    | 't2v'
    | 'i2v-first'
    | 'i2v-first-last'
    | 'refer'
    | 'feature-refer'
    | 'feature-first-frame'
    | 'base'
    | 'base-refer'
    | 'custom' {
    if (media.length === 0) return 't2v';
    const types = new Set(media.map((m) => m.type));
    if (types.size === 1) {
      if (types.has('first_frame')) return 'i2v-first';
      if (types.has('refer')) return 'refer';
      if (types.has('base')) return 'base';
    }
    if (types.size === 2) {
      if (types.has('first_frame') && types.has('last_frame')) {
        return 'i2v-first-last';
      }
      if (types.has('feature') && types.has('refer')) return 'feature-refer';
      if (types.has('feature') && types.has('first_frame')) {
        return 'feature-first-frame';
      }
      if (types.has('base') && types.has('refer')) return 'base-refer';
    }
    return 'custom';
  }

  private parseMedia(v: unknown): KlingMediaItem[] {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) {
      throw new ProviderError(
        'media must be an array',
        'kling',
        'INVALID_MEDIA',
        false,
      );
    }
    const validTypes: ReadonlySet<KlingMediaType> = new Set([
      'first_frame',
      'last_frame',
      'refer',
      'base',
      'feature',
    ]);
    const out: KlingMediaItem[] = [];
    for (let i = 0; i < v.length; i++) {
      const item = v[i];
      if (!item || typeof item !== 'object') {
        throw new ProviderError(
          `media[${i}] must be an object`,
          'kling',
          'INVALID_MEDIA',
          false,
        );
      }
      const t = (item as { type?: unknown }).type;
      const u = (item as { url?: unknown }).url;
      if (typeof t !== 'string' || !validTypes.has(t as KlingMediaType)) {
        throw new ProviderError(
          `media[${i}].type must be one of first_frame|last_frame|refer|base|feature`,
          'kling',
          'INVALID_MEDIA',
          false,
        );
      }
      if (typeof u !== 'string' || !u) {
        throw new ProviderError(
          `media[${i}].url must be a non-empty string`,
          'kling',
          'INVALID_MEDIA',
          false,
        );
      }
      const next: KlingMediaItem = { type: t as KlingMediaType, url: u };
      const kos = (item as { keep_original_sound?: unknown }).keep_original_sound;
      if (kos === 'yes' || kos === 'no') {
        next.keep_original_sound = kos;
      }
      out.push(next);
    }
    return out;
  }

  private parseMultiPrompt(v: unknown): KlingMultiPrompt[] {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) {
      throw new ProviderError(
        'multi_prompt must be an array',
        'kling',
        'INVALID_MULTI_PROMPT',
        false,
      );
    }
    return v.map((p, i) => {
      if (!p || typeof p !== 'object') {
        throw new ProviderError(
          `multi_prompt[${i}] must be an object`,
          'kling',
          'INVALID_MULTI_PROMPT',
          false,
        );
      }
      const idx = (p as { index?: unknown }).index;
      const prompt = (p as { prompt?: unknown }).prompt;
      const duration = (p as { duration?: unknown }).duration;
      if (typeof idx !== 'number' || !Number.isInteger(idx)) {
        throw new ProviderError(
          `multi_prompt[${i}].index must be an integer`,
          'kling',
          'INVALID_MULTI_PROMPT',
          false,
        );
      }
      if (typeof prompt !== 'string' || !prompt.trim()) {
        throw new ProviderError(
          `multi_prompt[${i}].prompt must be a non-empty string`,
          'kling',
          'INVALID_MULTI_PROMPT',
          false,
        );
      }
      if (typeof duration !== 'number' || !Number.isInteger(duration)) {
        throw new ProviderError(
          `multi_prompt[${i}].duration must be an integer`,
          'kling',
          'INVALID_MULTI_PROMPT',
          false,
        );
      }
      return { index: idx, prompt, duration };
    });
  }

  private parseElementList(v: unknown): KlingElement[] {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) {
      throw new ProviderError(
        'element_list must be an array',
        'kling',
        'INVALID_ELEMENT_LIST',
        false,
      );
    }
    return v.map((e, i) => {
      if (!e || typeof e !== 'object') {
        throw new ProviderError(
          `element_list[${i}] must be an object`,
          'kling',
          'INVALID_ELEMENT_LIST',
          false,
        );
      }
      const id = (e as { element_id?: unknown }).element_id;
      if (typeof id !== 'number' || !Number.isInteger(id)) {
        throw new ProviderError(
          `element_list[${i}].element_id must be an integer`,
          'kling',
          'INVALID_ELEMENT_LIST',
          false,
        );
      }
      return { element_id: id };
    });
  }
}
