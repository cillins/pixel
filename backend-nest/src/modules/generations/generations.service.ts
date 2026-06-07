import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { TasksService } from '../tasks/tasks.service';
import { ModelConfigService } from '../config/model-config.service';
import { VideoExportService } from './export/video-export.service';
import {
  AudioGenerationDto,
  ExportProjectDto,
  ExportProjectResponseDto,
  LegacyAudioGenerationDto,
} from './dto/audio.dto';
import { BatchGenerationDto, BatchGenerationResponseDto } from './dto/batch.dto';
import { ImageGenerationDto, UpscaleImageDto, UpscaleImageResponseDto } from './dto/image.dto';
import { MusicGenerationDto } from './dto/music.dto';
import { VideoGenerationDto } from './dto/video.dto';

/**
 * Thin orchestration layer over the existing `TasksService`:
 *
 *   1. Validate the high-level request (DTO already did the structural
 *      check — we add semantic guards: model must be registered, must
 *      match the requested type).
 *   2. Resolve `size` from `aspect_ratio + resolution` using the
 *      provider model's `resolutions` table, with a hard-coded
 *      fallback (mirrors `image.py:60-101`).
 *   3. Sanitise `image_inputs` / `video_inputs` / `audio_inputs` —
 *      leave relative URLs alone, leave absolute URLs alone, and
 *      refuse `data:` URIs (Python's `ensure_url` does roughly the
 *      same — see `generations/helpers.py`).
 *   4. Hand off to `TasksService.create()` which writes the row and
 *      enqueues the BullMQ job. The worker does the actual provider
 *      call in the background.
 *
 * The five submit methods (`submitImage`, `submitVideo`, ...) all
 * follow the same shape, so the logic lives in a private
 * `submit()` helper.
 */
@Injectable()
export class GenerationsService {
  private readonly logger = new Logger(GenerationsService.name);

  constructor(
    private readonly tasks: TasksService,
    private readonly modelConfig: ModelConfigService,
    private readonly videoExport: VideoExportService,
  ) {}

  // =========================================================================
  // Per-type submission
  // =========================================================================

  async submitImage(dto: ImageGenerationDto, userId: string | null) {
    const params = this.sanitizeMediaParams(dto);
    params['size'] = this.resolveSize(dto.model, dto.aspectRatio, dto.resolution);
    params['n'] = dto.n ?? 1;
    params['prompt'] = dto.prompt;
    if (dto.negativePrompt != null) params['negativePrompt'] = dto.negativePrompt;
    if (dto.imageInputs?.length) params['imageInputs'] = dto.imageInputs;
    if (dto.extraParams) Object.assign(params, dto.extraParams);
    return this.submit('image', dto.model, params, dto.projectId ?? null, userId);
  }

  async submitVideo(dto: VideoGenerationDto, userId: string | null) {
    const params = this.sanitizeMediaParams(dto);
    if (dto.prompt) params['prompt'] = dto.prompt;
    if (dto.negativePrompt != null) params['negativePrompt'] = dto.negativePrompt;
    if (dto.imageInputs?.length) params['imageInputs'] = dto.imageInputs;
    if (dto.videoInputs?.length) params['videoInputs'] = dto.videoInputs;
    if (dto.audioInputs?.length) params['audioInputs'] = dto.audioInputs;
    params['enableAudio'] = dto.enableAudio ?? true;
    params['duration'] = dto.duration ?? 5;
    if (dto.aspectRatio) params['aspectRatio'] = dto.aspectRatio;
    if (dto.resolution) params['resolution'] = dto.resolution;
    params['n'] = dto.n ?? 1;
    if (dto.cameraControl) params['cameraControl'] = dto.cameraControl;
    if (dto.shotType) params['shotType'] = dto.shotType;
    if (dto.extraParams) Object.assign(params, dto.extraParams);
    return this.submit('video', dto.model, params, dto.projectId ?? null, userId);
  }

  async submitAudio(dto: AudioGenerationDto, userId: string | null) {
    const params: Record<string, unknown> = {
      text: dto.text,
      voice: dto.voice ?? null,
    };
    if (dto.storyboardId) params['storyboardId'] = dto.storyboardId;
    if (dto.extraParams) Object.assign(params, dto.extraParams);
    return this.submit('audio', dto.model, params, dto.projectId ?? null, userId);
  }

  /**
   * Legacy `POST /audio/generate` — model is optional. Falls back to
   * the system default audio model when caller didn't specify.
   */
  async submitLegacyAudio(dto: LegacyAudioGenerationDto, userId: string | null) {
    const model = dto.model ?? this.modelConfig.getDefault('audio');
    if (!model) {
      throw new NotFoundException({
        code: '4040',
        message: 'No default audio model configured',
        data: null,
      });
    }
    const params: Record<string, unknown> = {
      text: dto.text,
      voice: dto.voice ?? null,
      provider: dto.provider ?? null,
    };
    if (dto.storyboardId) params['storyboardId'] = dto.storyboardId;
    if (dto.extraParams) Object.assign(params, dto.extraParams);
    const result = await this.submit('audio', model, params, dto.projectId ?? null, userId);
    // Legacy shape — also include an empty `audio_url` for backwards compat.
    return { ...result, audio_url: null };
  }

  async submitMusic(dto: MusicGenerationDto, userId: string | null) {
    const params: Record<string, unknown> = {
      mode: dto.mode ?? 'music',
      prompt: dto.prompt ?? null,
      lyrics: dto.lyrics ?? null,
      lyricsPrompt: dto.lyricsPrompt ?? null,
      title: dto.title ?? null,
      lyricsMode: dto.lyricsMode ?? 'write_full_song',
      seedLyrics: dto.seedLyrics ?? null,
      outputFormat: dto.outputFormat ?? 'url',
      stream: dto.stream ?? false,
      audioSetting: dto.audioSetting ?? null,
      aigcWatermark: dto.aigcWatermark ?? false,
    };
    if (dto.extraParams) Object.assign(params, dto.extraParams);
    // The catalog only registers one `type='music'` (and one `type='lyrics'`
    // for lyrics-2.5). When the user picks `mode=lyrics` we still need a
    // concrete model id, so we match against the music catalog and stash
    // `mode` in the params for the executor.
    return this.submit('music', dto.model, params, dto.projectId ?? null, userId);
  }

  // =========================================================================
  // Upscale — synchronous
  // =========================================================================

  async upscale(dto: UpscaleImageDto): Promise<UpscaleImageResponseDto> {
    // v1: returns the same URL — the real implementation needs an
    // upscale provider wired in. `ModelConfigService.getDefault('upscale')`
    // is the hook for that. We mirror the Python shape (original + upscaled)
    // so callers don't have to special-case the v1 stub.
    return { originalUrl: dto.imageUrl, upscaledUrl: dto.imageUrl };
  }

  // =========================================================================
  // Batch — fan-out into N task rows
  // =========================================================================

  async submitBatch(dto: BatchGenerationDto, userId: string | null): Promise<BatchGenerationResponseDto> {
    const taskIds: string[] = [];
    const errors: Array<{ index: number; error: string }> = [];
    for (let idx = 0; idx < dto.items.length; idx++) {
      const item = dto.items[idx]!;
      try {
        const type = item.type;
        const model = item.model ?? this.modelConfig.getDefault(type);
        if (!model) {
          errors.push({ index: idx, error: `No model and no default configured for type=${type}` });
          continue;
        }
        const params: Record<string, unknown> = { ...item };
        delete params['type'];
        // Map common aliases
        if (item.prompt) params['prompt'] = item.prompt;
        if (item.text) params['text'] = item.text;
        if (item.imageUrl) params['imageInputs'] = [item.imageUrl];
        const created = await this.tasks.create(
          {
            type,
            model,
            params,
            project_id: null,
            priority: 5,
          },
          userId,
        );
        taskIds.push(created.id);
      } catch (err) {
        errors.push({ index: idx, error: (err as Error).message });
      }
    }
    return {
      taskIds,
      total: dto.items.length,
      created: taskIds.length,
      failed: errors.length,
      errors,
    };
  }

  // =========================================================================
  // Export (audio module)
  // =========================================================================

  async exportProject(
    projectId: string,
    dto: ExportProjectDto,
    _userId: string | null,
  ): Promise<ExportProjectResponseDto> {
    try {
      const result = await this.videoExport.exportProject(projectId, dto.format);
      return {
        projectId,
        format: dto.format,
        mediaUrls: [],
        downloadUrl: result.video_url,
        status: result.status,
      };
    } catch (err) {
      this.logger.error(`Export failed for project ${projectId}: ${(err as Error).message}`);
      return {
        projectId,
        format: dto.format,
        mediaUrls: [],
        downloadUrl: null,
        status: 'FAILED',
      };
    }
  }

  // =========================================================================
  // Private helpers
  // =========================================================================

  /**
   * Single funnel for "create a task row + enqueue a BullMQ job".
   * The worker (`tasks.processor.ts`) is what actually dispatches to
   * the provider — see `ProviderExecutor.execute()`.
   */
  private async submit(
    type: string,
    model: string,
    params: Record<string, unknown>,
    projectId: string | null,
    userId: string | null,
  ) {
    // Validate the model is known to the catalog. Avoids enqueuing
    // jobs that the worker will then fail to dispatch.
    const cfg = this.modelConfig.getConfig(model);
    if (!cfg) {
      throw new NotFoundException({
        code: '4040',
        message: `Unknown model: ${model}. Check /config/models for the available list.`,
        data: null,
      });
    }
    if (cfg.type !== type) {
      throw new NotFoundException({
        code: '4040',
        message: `Model ${model} is of type '${cfg.type}', not '${type}'`,
        data: null,
      });
    }
    const task = await this.tasks.create(
      { type, model, params, project_id: projectId, priority: 5 },
      userId,
    );
    return { task_id: task.id, status: task.status };
  }

  /**
   * Walk the `image_inputs` / `video_inputs` / `audio_inputs` arrays
   * on a request and decide whether each URL is usable. We accept:
   *
   *   - relative URLs starting with `/` (served by our own /files
   *     proxy — no need to fetch)
   *   - absolute http(s) URLs (left as-is, the worker downloads)
   *
   * We reject `data:` URIs and anything else (Python's `ensure_url`
   * does roughly the same).
   */
  private sanitizeMediaParams(dto: { imageInputs?: string[]; videoInputs?: string[]; audioInputs?: string[] }) {
    const params: Record<string, unknown> = {};
    const fields: Array<keyof typeof dto> = ['imageInputs', 'videoInputs', 'audioInputs'];
    for (const f of fields) {
      const arr = dto[f];
      if (!arr) continue;
      const cleaned = arr.filter((u) => {
        if (!u) return false;
        if (u.startsWith('/')) return true;
        if (/^https?:\/\//.test(u)) return true;
        this.logger.warn(`dropping unrecognised URL on ${String(f)}: ${u.slice(0, 60)}…`);
        return false;
      });
      if (cleaned.length) params[String(f)] = cleaned;
    }
    return params;
  }

  /**
   * Resolve `(aspect_ratio, resolution)` to a concrete `WxH` string
   * the provider expects. Mirrors `image.py:60-101` — looks at the
   * model's `resolutions` config first, then falls back to a hard
   * table of common sizes.
   */
  private resolveSize(model: string, aspectRatio?: string | null, resolution?: string | null): string | null {
    if (!aspectRatio) return null;
    const cfg = this.modelConfig.getConfig(model);
    const resLevel = resolution ?? '1K';
    // 1) Model-defined resolution table.
    const tbl = (cfg?.resolutions ?? {}) as Record<string, Record<string, string>>;
    const match = tbl[resLevel]?.[aspectRatio];
    if (match) return match;

    // 2) Hard-coded fallback (used by every model that omits
    //    `resolutions` from its JSON).
    const FALLBACK: Record<string, Record<string, string>> = {
      '1K': {
        '16:9': '1280*720',
        '9:16': '720*1280',
        '1:1': '1024*1024',
        '4:3': '1280*960',
        '3:4': '960*1280',
        '2.35:1': '1280*544',
      },
      '2K': {
        '16:9': '2560*1440',
        '9:16': '1440*2560',
        '1:1': '2048*2048',
        '4:3': '2560*1920',
        '3:4': '1920*2560',
      },
      '4K': {
        '16:9': '3840*2160',
        '9:16': '2160*3840',
        '1:1': '4096*4096',
        '4:3': '3840*2880',
        '3:4': '2880*3840',
      },
    };
    return FALLBACK[resLevel]?.[aspectRatio] ?? null;
  }
}
