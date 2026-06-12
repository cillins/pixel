import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TasksQueueService } from '../tasks/tasks.queue';

/**
 * Admin-only task operations. Sits ON TOP of the user-scoped TasksService
 * so admin endpoints never go through ownership checks. Mirrors the
 * surface of `backend/src/api/admin/tasks.py` 1:1.
 *
 * Two responsibilities that don't belong in the user-facing TasksService:
 *   - cross-user filtering (no user_id scope)
 *   - hard deletes (regular cancel only flips status; admin DELETE removes
 *     the row, after first removing the BullMQ job so the worker doesn't
 *     pick up a row that no longer exists)
 */
@Injectable()
export class AdminTasksService {
  private readonly logger = new Logger(AdminTasksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queueSvc: TasksQueueService,
  ) {}

  // ===== list / stats =====

  /**
   * Paginated task list with no user scope. `task_type` is an alias for
   * the user-side `type` field — both are accepted to match the Python
   * surface (`backend/src/api/admin/tasks.py`).
   */
  async list(args: {
    page: number;
    pageSize: number;
    type?: string;
    status?: string;
    userId?: string;
    projectId?: string;
  }) {
    const where: Prisma.tasksWhereInput = {};
    if (args.type) where.type = args.type;
    if (args.status) where.status = args.status;
    if (args.userId) where.user_id = args.userId;
    if (args.projectId) where.project_id = args.projectId;
    const [items, total] = await Promise.all([
      this.prisma.tasks.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
        include: {
          users: { select: { id: true, username: true, email: true } },
          projects: { select: { id: true, name: true } },
        },
      }),
      this.prisma.tasks.count({ where }),
    ]);
    return { items, total };
  }

  /**
   * Global aggregates. Reuses the same shape as
   * `TasksRepository.stats()` but is called WITHOUT a user_id scope,
   * so we duplicate the logic here rather than leaking "no filter"
   * semantics into the user-side repository.
   */
  async stats() {
    const [byStatus, byType, total] = await Promise.all([
      this.prisma.tasks.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.tasks.groupBy({
        by: ['type'],
        _count: { _all: true },
      }),
      this.prisma.tasks.count(),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const row of byStatus) {
      statusCounts[row.status] = row._count._all;
    }
    const typeCounts: Record<string, number> = {};
    for (const row of byType) {
      typeCounts[row.type] = row._count._all;
    }

    const dayAgo = Math.floor(Date.now() / 1000) - 86_400;
    const last24h = await this.prisma.tasks.count({
      where: { created_at: { gte: dayAgo } },
    });

    return {
      total,
      by_status: statusCounts,
      by_type: typeCounts,
      last_24h: last24h,
    };
  }

  /**
   * BullMQ-side stats: how many jobs are waiting / active / etc. Redis
   * down → return zeros and `redis_connected: false` rather than 500.
   */
  async queueStatus() {
    try {
      const counts = await this.queueSvc.jobCounts();
      return {
        ...counts,
        redis_connected: await this.queueSvc.ping(),
      };
    } catch (err) {
      this.logger.warn(
        `BullMQ jobCounts failed: ${(err as Error).message}`,
      );
      return {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
        redis_connected: false,
      };
    }
  }

  async getById(id: string) {
    const include = {
      users: { select: { id: true, username: true, email: true } },
      projects: { select: { id: true, name: true } },
    };
    // Try primary key first, then fall back to provider_task_id
    // (e.g. "sync-3b67e1f2-..." is a provider_task_id, not the task PK)
    let task = await this.prisma.tasks.findUnique({
      where: { id },
      include,
    });
    if (!task) {
      task = await this.prisma.tasks.findFirst({
        where: { provider_task_id: id },
        include,
      });
    }
    if (!task) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    return task;
  }

  // ===== mutations =====

  /**
   * Re-enqueue a failed/retrying/timeout task. The Python port only
   * accepts `failed` and `timeout` (see `tasks.py:224`) — we add
   * `retrying` because the Nest worker can park tasks in that state
   * after BullMQ surface-level failures.
   *
   * Returns the updated row. Throws 404 when the task is missing OR
   * in a state that cannot be retried (matches Python's error shape).
   */
  async retry(id: string) {
    const task = await this.prisma.tasks.findUnique({ where: { id } });
    if (!task) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    if (!['failed', 'retrying', 'timeout', 'cancelled'].includes(task.status)) {
      throw new BadRequestException({
        code: '4400',
        message: `Cannot retry task with status: ${task.status}`,
      });
    }
    const now = Date.now() / 1000;
    const updated = await this.prisma.tasks.update({
      where: { id },
      data: {
        status: 'pending',
        retry_count: 0,
        error: null,
        started_at: null,
        completed_at: null,
        updated_at: now,
      },
    });

    // Re-enqueue so the worker actually picks it up. Best-effort: if
    // Redis is down we still keep the row in `pending` — the user can
    // call /retry again once Redis recovers. Mirrors the existing
    // tasks.service.ts create() flow.
    try {
      await this.queueSvc.getQueue().add(
        'generate',
        {
          taskId: updated.id,
          type: updated.type,
          model: updated.model,
          provider: updated.provider,
          params: updated.params,
        },
        { jobId: updated.id, priority: 5 },
      );
    } catch (err) {
      this.logger.error(
        `Failed to re-enqueue task ${updated.id}: ${(err as Error).message}`,
      );
    }

    return updated;
  }

  /**
   * Hard-delete a single task. The Python port does this too
   * (`tasks.py:169`), but it forgets to remove the BullMQ job — if the
   * worker picks it up later it will read a non-existent row and
   * crash. We close that gap by removing the job first.
   */
  async hardDelete(id: string) {
    const existing = await this.prisma.tasks.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    }
    await this.removeBullJob(id);
    await this.prisma.tasks.delete({ where: { id } });
  }

  // ===== batch operations =====

  /**
   * Batch retry. Accepts a mix of valid + invalid ids and returns
   * both lists so the UI can show partial success. Mirrors the
   * Python shape (`tasks.py:198`).
   */
  async batchRetry(ids: string[]) {
    const retried: string[] = [];
    const failed: { id: string; reason: string }[] = [];
    const now = Date.now() / 1000;

    for (const id of ids) {
      const task = await this.prisma.tasks.findUnique({ where: { id } });
      if (!task) {
        failed.push({ id, reason: 'Task not found' });
        continue;
      }
      if (!['failed', 'retrying', 'timeout', 'cancelled'].includes(task.status)) {
        failed.push({
          id,
          reason: `Cannot retry task with status: ${task.status}`,
        });
        continue;
      }
      await this.prisma.tasks.update({
        where: { id },
        data: {
          status: 'pending',
          retry_count: 0,
          error: null,
          started_at: null,
          completed_at: null,
          updated_at: now,
        },
      });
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
          { jobId: task.id, priority: 5 },
        );
      } catch (err) {
        this.logger.warn(
          `batchRetry: enqueue ${id} failed: ${(err as Error).message}`,
        );
      }
      retried.push(id);
    }

    return {
      retried,
      failed,
      total: ids.length,
      success_count: retried.length,
      message: `Successfully queued ${retried.length} tasks for retry`,
    };
  }

  async batchCancel(ids: string[]) {
    const cancelled: string[] = [];
    const failed: { id: string; reason: string }[] = [];
    const now = Date.now() / 1000;

    for (const id of ids) {
      const task = await this.prisma.tasks.findUnique({ where: { id } });
      if (!task) {
        failed.push({ id, reason: 'Task not found' });
        continue;
      }
      if (!['pending', 'processing', 'retrying'].includes(task.status)) {
        failed.push({
          id,
          reason: `Cannot cancel task with status: ${task.status}`,
        });
        continue;
      }
      // Best-effort: pull the BullMQ job so a worker never picks it up.
      await this.removeBullJob(id);
      await this.prisma.tasks.update({
        where: { id },
        data: { status: 'cancelled', completed_at: now, updated_at: now },
      });
      cancelled.push(id);
    }

    return {
      cancelled,
      failed,
      total: ids.length,
      success_count: cancelled.length,
      message: `Successfully cancelled ${cancelled.length} tasks`,
    };
  }

  /**
   * Batch hard-delete. Single SQL via `deleteMany` is fine for the
   * DB layer, but we still iterate to remove BullMQ jobs first so
   * workers don't see a row that's about to disappear.
   */
  async batchDelete(ids: string[]) {
    const deleted: string[] = [];
    const failed: { id: string; reason: string }[] = [];

    for (const id of ids) {
      const existing = await this.prisma.tasks.findUnique({ where: { id } });
      if (!existing) {
        failed.push({ id, reason: 'Task not found' });
        continue;
      }
      await this.removeBullJob(id);
      deleted.push(id);
    }

    if (deleted.length > 0) {
      await this.prisma.tasks.deleteMany({
        where: { id: { in: deleted } },
      });
    }

    return {
      deleted,
      failed,
      total: ids.length,
      success_count: deleted.length,
      message: `Successfully deleted ${deleted.length} tasks`,
    };
  }

  /**
   * Cleanup completed tasks older than N days. Mirrors Python's
   * `cleanup_completed_tasks` (`tasks.py:345`) — same threshold
   * semantics, same cutoff timestamp logic.
   */
  async cleanupCompleted(days: number) {
    const cutoff = Date.now() / 1000 - days * 86_400;
    const stale = await this.prisma.tasks.findMany({
      where: { status: 'success', completed_at: { lt: cutoff } },
      select: { id: true },
    });
    if (stale.length > 0) {
      const ids = stale.map((t) => t.id);
      for (const id of ids) {
        await this.removeBullJob(id);
      }
      await this.prisma.tasks.deleteMany({
        where: { id: { in: ids } },
      });
    }
    return {
      deleted_count: stale.length,
      older_than_days: days,
      cutoff_date: new Date(cutoff * 1000).toISOString(),
      message: `Successfully deleted ${stale.length} completed tasks older than ${days} days`,
    };
  }

  // ===== internals =====

  /**
   * Removes a BullMQ job by task id. Best-effort: if the job is
   * already gone (completed + auto-pruned) or Redis is down, we
   * silently swallow the error and let the DB write proceed.
   *
   * The job id is the task id (see TasksService.create:77) so a single
   * lookup is enough — no separate Bull→DB mapping table needed.
   */
  private async removeBullJob(taskId: string): Promise<void> {
    try {
      const job = await this.queueSvc.getQueue().getJob(taskId);
      if (job) {
        await job.remove();
      }
    } catch (err) {
      this.logger.warn(
        `removeBullJob(${taskId}) failed: ${(err as Error).message}`,
      );
    }
  }
}
