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
  MiniMaxAudioPollResponse,
  MiniMaxAudioSubmitRequest,
  MiniMaxAudioSubmitResponse,
} from './minimax.types';

/**
 * MiniMaxAudioService — TTS via MiniMax async t2a API.
 *
 * Models: speech-2.8-hd, speech-2.6-hd, speech-2.8-turbo, speech-2.6-turbo
 *
 * Flow:
 *   1. POST /t2a_async_v2 → task_id
 *   2. GET /query/t2a_async_query_v2?task_id=X → status + file_id/download_url
 *   3. If file_id: GET /files/retrieve_content?file_id=X → binary audio
 *
 * The endpoint is async — we submit and poll.
 */
@Injectable()
@AiProvider()
export class MiniMaxAudioService implements Provider {
  readonly id = 'minimax' as const;
  readonly kinds = ['audio'] as const;
  private readonly logger = new Logger(MiniMaxAudioService.name);

  private static readonly MODEL_PREFIXES = ['speech-2.'];

  constructor(private readonly http: MiniMaxHttp) {}

  supports(modelKey: string): boolean {
    return MiniMaxAudioService.MODEL_PREFIXES.some((p) => modelKey.startsWith(p));
  }

  async submit(
    modelKey: string,
    params: Record<string, unknown>,
    ctx?: ProviderContext,
  ): Promise<SubmitResult> {
    await this.http.assertKey(ctx?.userId);

    const text = typeof params.text === 'string' ? params.text.trim() : '';
    if (!text) {
      throw new ProviderError('text is required for audio generation', 'minimax', 'MISSING_TEXT', false);
    }

    const voice = (typeof params.voice === 'string' ? params.voice : null) ?? 'male-qn-qingse';
    const fmt = (typeof params.response_format === 'string' ? params.response_format : null)
      ?? (typeof params.format === 'string' ? params.format : null)
      ?? 'mp3';
    const sampleRate = Number(params.audio_sample_rate ?? params.sample_rate ?? 32000);
    const speed = Number(params.speed ?? 1.0);

    const body: MiniMaxAudioSubmitRequest = {
      model: modelKey,
      text,
      language_boost: (typeof params.language_boost === 'string' ? params.language_boost : 'auto'),
      voice_setting: { voice_id: voice, speed, vol: 1.0, pitch: 0 },
      audio_setting: {
        audio_sample_rate: sampleRate,
        bitrate: 128000,
        format: fmt,
        channel: 1,
      },
    };

    const response = await this.http.post<MiniMaxAudioSubmitResponse>(
      '/t2a_async_v2',
      body,
      { timeoutMs: 60_000, userId: ctx?.userId },
    );

    this.http.ensureSuccess(response, 'audio submit');

    const taskId = this.http.extractTaskId(response as unknown as Record<string, unknown>);
    if (!taskId) {
      throw new ProviderError(
        'MiniMax audio: no task_id in response',
        'minimax',
        'NO_TASK_ID',
        false,
      );
    }

    return { providerTaskId: taskId, meta: { model: modelKey, voice } };
  }

  async poll(
    _modelKey: string,
    providerTaskId: string,
    ctx?: ProviderContext,
  ): Promise<PollResult> {
    try {
      const response = await this.http.get<MiniMaxAudioPollResponse>(
        `/query/t2a_async_query_v2?task_id=${encodeURIComponent(providerTaskId)}`,
        { userId: ctx?.userId },
      );

      this.http.ensureSuccess(response, 'audio poll');

      const payload = response.data ?? response;
      const status = (
        payload.status ?? response.status ?? payload.task_status ?? response.task_status ?? 'unknown'
      ).toString().toLowerCase();

      const terminalSuccess = ['succeed', 'success', 'succeeded', 'done', 'completed'];
      const terminalFail = ['fail', 'failed', 'error'];

      if (terminalSuccess.includes(status)) {
        const fileId = payload.file_id ?? response.file_id;
        const downloadUrl =
          payload.download_url ?? payload.audio_url ?? payload.url ??
          response.download_url ?? response.audio_url ?? response.url;

        let audioUrl = downloadUrl ?? null;

        // If file_id is available, retrieve content URL
        if (fileId && !audioUrl) {
          try {
            const content = await this.http.get<Record<string, unknown>>(
              `/files/retrieve_content?file_id=${encodeURIComponent(fileId)}`,
              { userId: ctx?.userId },
            );
            audioUrl = (content.url as string) ?? null;
          } catch {
            this.logger.warn(`Failed to retrieve content for file_id=${fileId}`);
          }
        }

        if (!audioUrl) {
          return {
            status: 'failed',
            providerTaskId,
            error: 'MiniMax audio succeeded but no download URL returned',
            code: 'NO_OUTPUT',
          };
        }

        const result: GenerationOutput = {
          audio: [{ url: audioUrl, contentType: 'audio/mpeg' }],
          meta: { file_id: fileId, extra_info: payload.extra_info ?? response.extra_info },
        };
        return { status: 'succeeded', providerTaskId, result };
      }

      if (terminalFail.includes(status)) {
        return {
          status: 'failed',
          providerTaskId,
          error: `MiniMax audio task failed: ${status}`,
          code: status,
        };
      }

      return { status: 'pending', providerTaskId };
    } catch (err) {
      if (err instanceof ProviderError) {
        if (err.httpStatus && err.httpStatus >= 400 && err.httpStatus < 500) {
          return { status: 'failed', providerTaskId, error: err.message, code: err.code };
        }
        this.logger.warn(`minimax audio poll transient error for ${providerTaskId}: ${err.message}`);
        return { status: 'pending', providerTaskId };
      }
      this.logger.warn(`minimax audio poll unexpected error for ${providerTaskId}: ${(err as Error).message}`);
      return { status: 'pending', providerTaskId };
    }
  }
}
