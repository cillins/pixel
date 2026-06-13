import { Logger } from '@nestjs/common';
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Prisma } from '@prisma/client';
import { TasksRepository } from './tasks.repository';
import { ProviderExecutor } from '../providers/executor';
import { StorageService } from '../storage/storage.service';
import { ProviderError } from '../../common/http/axios-client.factory';

export interface GenerationJobData {
  taskId: string;
  type: string;
  model: string;
  provider: string;
  params: Prisma.JsonValue;
}

/**
 * BullMQ processor for generation jobs — uses `@nestjs/bullmq`'s
 * `@Processor` decorator for lifecycle management.
 *
 * Flow:
 *   1. Honour cancellation: if the DB row already says 'cancelled' we
 *      short-circuit before doing any work.
 *   2. Mark the row 'processing' and stamp started_at.
 *   3. Hand off to the ProviderExecutor (submit → poll) which calls the
 *      concrete provider (e.g. DashScope) and returns a normalized
 *      `GenerationOutput` of provider-signed URLs.
 *   4. Download each provider URL and re-upload to permanent storage via
 *      the StorageService (local disk for dev, Alibaba OSS for prod).
 *   5. Mark 'success' with the permanent URLs in `result.images`.
 *
 * If anything throws we mark the row 'failed' and re-raise so BullMQ's
 * `failed` event fires.
 */
@Processor('generation', { concurrency: 5 })
export class GenerationProcessor extends WorkerHost {
  private readonly logger = new Logger(GenerationProcessor.name);

  constructor(
    private readonly repo: TasksRepository,
    private readonly executor: ProviderExecutor,
    private readonly storage: StorageService,
  ) {
    super();
  }

  async process(job: Job<GenerationJobData>): Promise<void> {
    const { taskId } = job.data;
    const log = new Logger(`Task#${taskId}`);

    const task = await this.repo.findById(taskId);
    if (!task) {
      // Row was hard-deleted between enqueue and pickup — nothing to do.
      return;
    }
    if (task.status === 'cancelled') {
      return;
    }

    await this.repo.markProcessing(taskId);

    try {
      const params = (task.params ?? {}) as Record<string, unknown>;
      const out = await this.executor.execute({
        taskId,
        composite: task.model ?? 'unknown/unknown',
        params,
        // BYOK: hand the executor the row's user_id so the provider layer
        // can fall back to a stored user API key when no env key is set.
        userId: task.user_id ?? undefined,
        onSubmitted: (providerTaskId) => this.repo.setProviderTaskId(taskId, providerTaskId),
      });

      // Persist every media artifact.
      const storedImages = await Promise.all(
        (out.images ?? []).map(async (img, idx) => {
          const ext = extensionFromContentType(img.contentType);
          const key = `tasks/${taskId}/image_${idx}.${ext}`;
          const url = await this.storage.saveFromUrl(img.url, key, img.contentType);
          return {
            url: url ?? img.url,
            storage_key: key,
            type: 'image' as const,
          };
        }),
      );
      const storedVideos = await Promise.all(
        (out.videos ?? []).map(async (vid, idx) => {
          const ext = extensionFromContentType(vid.contentType);
          const key = `tasks/${taskId}/video_${idx}.${ext}`;
          const url = await this.storage.saveFromUrl(vid.url, key, vid.contentType);
          return { url: url ?? vid.url, storage_key: key, type: 'video' as const };
        }),
      );
      const storedAudio = await Promise.all(
        (out.audio ?? []).map(async (aud, idx) => {
          const ext = extensionFromContentType(aud.contentType);
          const key = `tasks/${taskId}/audio_${idx}.${ext}`;
          const url = await this.storage.saveFromUrl(aud.url, key, aud.contentType);
          return { url: url ?? aud.url, storage_key: key, type: 'audio' as const };
        }),
      );

      const allMedia = [...storedImages, ...storedVideos, ...storedAudio];
      if (allMedia.length === 0 && !out.text) {
        throw new ProviderError(
          'Provider returned no media or text',
          'unknown',
          'EMPTY_RESULT',
          false,
        );
      }

      const result: Prisma.InputJsonValue = {
        provider: task.provider,
        model: task.model,
        provider_task_id: out.meta?.['provider_task_id'] ?? null,
        request_id: out.meta?.['request_id'] ?? null,
        usage: out.meta?.['usage'] ?? null,
        images: storedImages,
        videos: storedVideos,
        audio: storedAudio,
        text: out.text ?? null,
        ...(out.meta ?? {}),
      };
      await this.repo.markSuccess(taskId, result);
      log.log(
        `task success: ${allMedia.length} media item(s) stored (storage=${this.storage.providerName})`,
      );
    } catch (err) {
      const message = (err as Error).message;
      await this.repo.markFailed(taskId, message);
      throw err;
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, err: Error): void {
    this.logger.error(
      `job ${job?.id ?? '?'} failed: ${err.message}`,
      err.stack,
    );
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    this.logger.log(`job ${job.id} completed`);
  }
}

function extensionFromContentType(ct?: string): string {
  if (!ct) return 'bin';
  if (ct.includes('png')) return 'png';
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
  if (ct.includes('webp')) return 'webp';
  if (ct.includes('mp4')) return 'mp4';
  if (ct.includes('quicktime')) return 'mov';
  if (ct.includes('mpeg')) return 'mp3';
  if (ct.includes('wav')) return 'wav';
  if (ct.includes('ogg')) return 'ogg';
  return 'bin';
}
