import { Job } from 'bullmq';
import { Prisma } from '@prisma/client';
import { Logger } from '@nestjs/common';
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
 * Phase 4 worker — real provider dispatch.
 *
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
export async function processGenerationJob(
  job: Job<GenerationJobData>,
  repo: TasksRepository,
  executor: ProviderExecutor,
  storage: StorageService,
): Promise<void> {
  const { taskId } = job.data;
  const log = new Logger(`Task#${taskId}`);

  const task = await repo.findById(taskId);
  if (!task) {
    // Row was hard-deleted between enqueue and pickup — nothing to do.
    return;
  }
  if (task.status === 'cancelled') {
    return;
  }

  await repo.markProcessing(taskId);

  try {
    const params = (task.params ?? {}) as Record<string, unknown>;
    const out = await executor.execute({
      taskId,
      composite: task.model ?? 'unknown/unknown', // "dashscope/wan2.7-image"
      params,
      // BYOK: hand the executor the row's user_id so the provider layer
      // can fall back to a stored user API key when no env key is set.
      userId: task.user_id ?? undefined,
      onSubmitted: (providerTaskId) => repo.setProviderTaskId(taskId, providerTaskId),
    });

    // Persist every media artifact. For images this is the only type we
    // handle today, but the same pattern works for video / audio later.
    const storedImages = await Promise.all(
      (out.images ?? []).map(async (img, idx) => {
        const ext = extensionFromContentType(img.contentType);
        const key = `tasks/${taskId}/image_${idx}.${ext}`;
        const url = await storage.saveFromUrl(img.url, key, img.contentType);
        return {
          url: url ?? img.url, // fall back to the provider URL on failure
          type: 'image' as const,
        };
      }),
    );
    const storedVideos = await Promise.all(
      (out.videos ?? []).map(async (vid, idx) => {
        const ext = extensionFromContentType(vid.contentType);
        const key = `tasks/${taskId}/video_${idx}.${ext}`;
        const url = await storage.saveFromUrl(vid.url, key, vid.contentType);
        return { url: url ?? vid.url, type: 'video' as const };
      }),
    );
    const storedAudio = await Promise.all(
      (out.audio ?? []).map(async (aud, idx) => {
        const ext = extensionFromContentType(aud.contentType);
        const key = `tasks/${taskId}/audio_${idx}.${ext}`;
        const url = await storage.saveFromUrl(aud.url, key, aud.contentType);
        return { url: url ?? aud.url, type: 'audio' as const };
      }),
    );

    const allMedia = [...storedImages, ...storedVideos, ...storedAudio];
    if (allMedia.length === 0 && !out.text) {
      // Provider succeeded but returned nothing usable — treat as failure
      // so the row reflects the real state.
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
    await repo.markSuccess(taskId, result);
    log.log(
      `task success: ${allMedia.length} media item(s) stored (storage=${storage.providerName})`,
    );
  } catch (err) {
    const message = (err as Error).message;
    await repo.markFailed(taskId, message);
    throw err;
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
