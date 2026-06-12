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
import {
  MiniMaxLyricsRequest,
  MiniMaxLyricsResponse,
  MiniMaxMusicResponse,
  MiniMaxMusicSubmitRequest,
} from './minimax.types';

/**
 * MiniMaxMusicService — music generation via MiniMax.
 *
 * Models: music-2.5 (music), lyrics-2.5 (lyrics generation)
 *
 * The API is synchronous: POST /music_generation → result with audio URL.
 * If lyrics are absent, we first call /lyrics_generation.
 *
 * Music generation is registered under kind='music'. The lyrics model
 * (lyrics-2.5) is exposed via a separate model key but shares this service.
 */
@Injectable()
@AiProvider()
export class MiniMaxMusicService implements Provider {
  readonly id = 'minimax' as const;
  readonly kinds = ['music'] as const;
  private readonly logger = new Logger(MiniMaxMusicService.name);

  private static readonly MODEL_KEYS: ReadonlySet<string> = new Set([
    'music-2.5',
    'lyrics-2.5',
  ]);

  constructor(private readonly http: MiniMaxHttp) {}

  supports(modelKey: string): boolean {
    return MiniMaxMusicService.MODEL_KEYS.has(modelKey);
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    // Lyrics-only model
    if (modelKey === 'lyrics-2.5') {
      return this.submitLyrics(params, ctx);
    }

    return this.submitMusic(modelKey, params, ctx);
  }

  async poll(
    _modelKey: string,
    providerTaskId: string,
    _ctx?: ProviderContext,
  ): Promise<PollResult> {
    return {
      status: 'failed',
      providerTaskId,
      error: 'MiniMax music is synchronous and does not support polling',
      code: 'NOT_POLLABLE',
    };
  }

  private async submitMusic(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    let lyrics = typeof params.lyrics === 'string' ? params.lyrics.trim() : '';
    let lyricsMeta: Record<string, unknown> | undefined;

    // Auto-generate lyrics if not provided
    if (!lyrics) {
      const lyricsPrompt = (
        (typeof params.lyrics_prompt === 'string' ? params.lyrics_prompt : null) ??
        (typeof params.lyricsPrompt === 'string' ? params.lyricsPrompt : null) ??
        (typeof params.prompt === 'string' ? params.prompt : null) ??
        ''
      ).trim();

      if (!lyricsPrompt) {
        throw new ProviderError(
          'lyrics or lyrics_prompt is required for music generation',
          'minimax',
          'MISSING_LYRICS',
          false,
        );
      }

      const lyricsResp = await this.http.post<MiniMaxLyricsResponse>(
        '/lyrics_generation',
        {
          mode: (typeof params.lyrics_mode === 'string' ? params.lyrics_mode : 'write_full_song'),
          prompt: lyricsPrompt,
          title: typeof params.title === 'string' ? params.title : undefined,
          lyrics: typeof params.seed_lyrics === 'string' ? params.seed_lyrics : undefined,
        } satisfies MiniMaxLyricsRequest,
        { timeoutMs: 60_000, userId: ctx?.userId },
      );

      this.http.ensureSuccess(lyricsResp, 'lyrics generation');

      lyrics = (lyricsResp.lyrics ?? '').trim();
      if (!lyrics) {
        throw new ProviderError(
          'MiniMax lyrics generation returned empty lyrics',
          'minimax',
          'EMPTY_LYRICS',
          false,
        );
      }
      lyricsMeta = {
        song_title: lyricsResp.song_title,
        style_tags: lyricsResp.style_tags,
      };
    }

    const outputFormat = typeof params.output_format === 'string' ? params.output_format : 'url';

    const body: MiniMaxMusicSubmitRequest = {
      model: modelKey,
      lyrics,
      output_format: outputFormat as 'url' | 'hex',
      stream: params.stream === true,
      aigc_watermark: params.aigc_watermark === true,
    };

    if (typeof params.prompt === 'string') {
      body.prompt = params.prompt;
    }
    if (typeof params.audio_setting === 'object' && params.audio_setting !== null) {
      body.audio_setting = params.audio_setting as Record<string, unknown>;
    }

    const response = await this.http.post<MiniMaxMusicResponse>(
      '/music_generation',
      body,
      { timeoutMs: 600_000, userId: ctx?.userId }, // Music gen can take long
    );

    this.http.ensureSuccess(response, 'music generation');

    const musicData = response.data;
    const statusCode = musicData?.status ?? 2;

    if (statusCode === 1) {
      throw new ProviderError(
        '音乐生成排队中或服务器繁忙，请稍后重试',
        'minimax',
        'QUEUE_BUSY',
        false,
      );
    }
    if (statusCode !== 2) {
      throw new ProviderError(
        `音乐生成返回异常状态(${statusCode})`,
        'minimax',
        `STATUS_${statusCode}`,
        false,
      );
    }

    const audioValue = musicData?.audio;
    if (!audioValue) {
      throw new ProviderError(
        'MiniMax music: no audio returned',
        'minimax',
        'NO_OUTPUT',
        false,
      );
    }

    const audioUrl = outputFormat === 'url' ? String(audioValue) : `data:audio/mpeg;base64,${audioValue}`;

    const result: GenerationOutput = {
      audio: [{ url: audioUrl, contentType: 'audio/mpeg' }],
      meta: { lyrics_meta: lyricsMeta },
    };

    return {
      providerTaskId: `sync-${randomUUID()}`,
      requestId: response.trace_id ?? response.id,
      immediate: result,
    };
  }

  private async submitLyrics(
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    const prompt = typeof params.prompt === 'string' ? params.prompt.trim() : '';
    if (!prompt) {
      throw new ProviderError('prompt is required for lyrics generation', 'minimax', 'MISSING_PROMPT', false);
    }

    const body: MiniMaxLyricsRequest = {
      mode: (typeof params.mode === 'string' ? params.mode : 'write_full_song'),
      prompt,
      title: typeof params.title === 'string' ? params.title : undefined,
      lyrics: typeof params.lyrics === 'string' ? params.lyrics : undefined,
    };

    const response = await this.http.post<MiniMaxLyricsResponse>(
      '/lyrics_generation',
      body,
      { timeoutMs: 60_000, userId: ctx?.userId },
    );

    this.http.ensureSuccess(response, 'lyrics generation');

    const result: GenerationOutput = {
      text: response.lyrics ?? '',
      meta: { song_title: response.song_title, style_tags: response.style_tags },
    };

    return {
      providerTaskId: `sync-${randomUUID()}`,
      immediate: result,
    };
  }
}
