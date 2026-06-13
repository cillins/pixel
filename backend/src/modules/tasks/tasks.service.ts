import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { TasksRepository } from './tasks.repository';
import { TasksQueueService } from './tasks.queue';
import { TASK_CONFIGS } from './task-config';
import {
  CreateTaskDto,
  ListTasksQueryDto,
} from './dto/task.dto';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class TasksService {
  private readonly logger = new Logger(TasksService.name);

  constructor(
    private readonly repo: TasksRepository,
    private readonly queueSvc: TasksQueueService,
    private readonly storage: StorageService,
  ) {}

  /**
   * Create a new task row and enqueue a BullMQ job.
   *
   * The `model` field is the composite "provider/model_key" string; we split
   * it once to extract the provider name and store both halves on the row.
   * The `type` must be a known key in TASK_CONFIGS — Zod already enforces
   * this at the controller, so we don't re-check here.
   */
  async create(dto: CreateTaskDto, userId?: string | null) {
    const config = TASK_CONFIGS[dto.type];
    if (!config) {
      // Defense in depth — Zod should have rejected this already.
      throw new BadRequestException({
        code: '4400',
        message: `Unknown task type: ${dto.type}`,
      });
    }
    const [provider, ...rest] = dto.model.split('/');
    if (!provider || rest.length === 0) {
      throw new BadRequestException({
        code: '4400',
        message: 'model must be in the form provider/model_key',
      });
    }

    const id = `task-${randomUUID()}`;
    const params = (dto.params ?? {}) as Prisma.InputJsonValue;
    const task = await this.repo.create({
      id,
      type: dto.type,
      model: dto.model,
      provider,
      params,
      maxRetries: config.maxRetries,
      userId: userId ?? null,
      projectId: dto.project_id ?? null,
    });

    // Use the taskId as the BullMQ jobId so the cancel handler can find the
    // job without an extra round-trip to store/look up a foreign key.
    try {
      await this.queueSvc.getQueue().add(
        'generate',
        {
          taskId: task.id,
          type: task.type,
          model: task.model,
          provider: task.provider,
          params: task.params,
        },
        {
          jobId: task.id,
          priority: dto.priority ?? 5,
        },
      );
    } catch (err) {
      // If Redis is down, roll the row back to failed so the API doesn't
      // leave a phantom 'pending' task behind.
      this.logger.error(
        `Failed to enqueue job for task ${task.id}: ${(err as Error).message}`,
      );
      await this.repo.markFailed(task.id, `enqueue error: ${(err as Error).message}`);
      throw err;
    }

    return task;
  }

  async getById(id: string, userId?: string | null) {
    const task = await this.repo.findById(id);
    if (!task) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    if (userId && task.user_id && task.user_id !== userId) {
      // Hide existence from non-owners — same shape as 404 to avoid
      // leaking other users' task ids.
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    return task;
  }

  async list(query: ListTasksQueryDto, userId?: string | null) {
    // Non-admin users are always scoped to their own user_id, regardless of
    // what they pass in the query. Admins can pass user_id to filter.
    const scopedUserId = userId ?? undefined;
    const { items, total } = await this.repo.list({
      page: query.page,
      pageSize: query.page_size,
      type: query.type,
      status: query.status,
      projectId: query.project_id,
      userId: scopedUserId,
    });
    return { items, total, page: query.page, page_size: query.page_size };
  }

  /**
   * Aggregate stats for the current user. Returns a flat shape
   * matching Python's `get_stats()` + an extra `by_type` rollup.
   *
   * We always scope to `userId` — admins wanting a global view use
   * `GET /api/v1/admin/tasks/stats` (see `src/modules/admin/`).
   */
  async stats(userId?: string | null) {
    return this.repo.stats(userId ?? undefined);
  }

  /**
   * Cancel a task.
   *
   * Behaviour mirrors Python's UnifiedTaskManager.cancel:
   *   - terminal states (success/failed/cancelled) are rejected with 409;
   *   - for pending jobs we try to remove the BullMQ job from the queue
   *     (so a worker never picks it up);
   *   - the row always ends up at status='cancelled' regardless.
   *
   * For jobs that are already active, the processor will observe the row
   * status at its next DB read and short-circuit. Real cancellation of an
   * in-flight provider call is Phase 4 territory.
   */
  async cancel(id: string, userId?: string | null) {
    const task = await this.repo.findById(id);
    if (!task) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    if (userId && task.user_id && task.user_id !== userId) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    if (
      task.status === 'success' ||
      task.status === 'failed' ||
      task.status === 'cancelled'
    ) {
      throw new BadRequestException({
        code: '4090',
        message: `Task is already in terminal state: ${task.status}`,
      });
    }

    if (task.status === 'pending') {
      try {
        const job = await this.queueSvc.getQueue().getJob(id);
        if (job) {
          await job.remove();
        }
      } catch (err) {
        // Best-effort: if Redis is down we still want to mark the row
        // cancelled, so the user gets a deterministic answer.
        this.logger.warn(
          `Could not remove BullMQ job ${id}: ${(err as Error).message}`,
        );
      }
    }

    // Decrement reference count for associated files
    if (task.status === 'success' && task.result) {
      const storageKeys = this.extractStorageKeys(task.result as Record<string, unknown>);
      if (storageKeys.length > 0) {
        await this.storage.decrementRefCountBatch(storageKeys);
        this.logger.log(`Decremented ref_count for ${storageKeys.length} file(s) from task ${id}`);
      }
    }

    await this.repo.markCancelled(id);
    // Re-read so the response reflects the post-cancel row.
    const updated = await this.repo.findById(id);
    if (!updated) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    return updated;
  }

  /**
   * Extract storage_keys from task result JSON
   */
  private extractStorageKeys(result: Record<string, unknown>): string[] {
    const keys: string[] = [];

    // Extract from images array
    const images = result['images'] as Array<Record<string, unknown>> | undefined;
    if (images) {
      for (const img of images) {
        if (img['storage_key']) {
          keys.push(img['storage_key'] as string);
        }
      }
    }

    // Extract from videos array
    const videos = result['videos'] as Array<Record<string, unknown>> | undefined;
    if (videos) {
      for (const vid of videos) {
        if (vid['storage_key']) {
          keys.push(vid['storage_key'] as string);
        }
      }
    }

    // Extract from audio array
    const audio = result['audio'] as Array<Record<string, unknown>> | undefined;
    if (audio) {
      for (const aud of audio) {
        if (aud['storage_key']) {
          keys.push(aud['storage_key'] as string);
        }
      }
    }

    return keys;
  }
}
