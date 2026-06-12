import { NotFoundException, BadRequestException } from '@nestjs/common';
import { AdminTasksService } from './admin-tasks.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TasksQueueService } from '../tasks/tasks.queue';

// ── Helpers ──────────────────────────────────────────────────────────────

function createMockPrisma(): jest.Mocked<PrismaService> {
  return {
    tasks: {
      findMany: jest.fn().mockResolvedValue([]),
      findUnique: jest.fn().mockResolvedValue(null),
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
  } as unknown as jest.Mocked<PrismaService>;
}

function createMockQueueSvc(): jest.Mocked<TasksQueueService> {
  const mockJob = { id: 'job-1', remove: jest.fn().mockResolvedValue(undefined) };
  return {
    getQueue: jest.fn().mockReturnValue({
      add: jest.fn().mockResolvedValue(mockJob),
      getJob: jest.fn().mockResolvedValue(mockJob),
    }),
    jobCounts: jest.fn().mockResolvedValue({ waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 }),
    ping: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<TasksQueueService>;
}

function taskRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'task-1',
    type: 'image',
    model: 'dashscope/z-image',
    provider: 'dashscope',
    params: { prompt: 'A cat' },
    status: 'pending',
    user_id: 'user-1',
    project_id: 'proj-1',
    provider_task_id: null,
    result: null,
    error: null,
    retry_count: 0,
    max_retries: 3,
    started_at: null,
    completed_at: null,
    created_at: Date.now() / 1000,
    updated_at: Date.now() / 1000,
    deleted_at: null,
    users: { id: 'user-1', username: 'alice', email: 'alice@test.com' },
    projects: { id: 'proj-1', name: 'My Project' },
    ...overrides,
  };
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('AdminTasksService', () => {
  let service: AdminTasksService;
  let prisma: jest.Mocked<PrismaService>;
  let queueSvc: jest.Mocked<TasksQueueService>;

  beforeEach(() => {
    prisma = createMockPrisma();
    queueSvc = createMockQueueSvc();
    service = new AdminTasksService(prisma, queueSvc);
  });

  // ═══ list ═══════════════════════════════════════════════════════════════

  describe('list', () => {
    it('returns paginated tasks with user/project includes', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([taskRow()]);
      (prisma.tasks.count as jest.Mock).mockResolvedValue(1);

      const result = await service.list({ page: 1, pageSize: 10 });

      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(prisma.tasks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            users: { select: { id: true, username: true, email: true } },
            projects: { select: { id: true, name: true } },
          },
        }),
      );
    });

    it('applies type filter', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.tasks.count as jest.Mock).mockResolvedValue(0);

      await service.list({ page: 1, pageSize: 10, type: 'video' });

      expect(prisma.tasks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ type: 'video' }) }),
      );
    });

    it('applies status filter', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.tasks.count as jest.Mock).mockResolvedValue(0);

      await service.list({ page: 1, pageSize: 10, status: 'failed' });

      expect(prisma.tasks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ status: 'failed' }) }),
      );
    });

    it('applies userId and projectId filters', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([]);
      (prisma.tasks.count as jest.Mock).mockResolvedValue(0);

      await service.list({ page: 1, pageSize: 10, userId: 'u1', projectId: 'p1' });

      expect(prisma.tasks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ user_id: 'u1', project_id: 'p1' }),
        }),
      );
    });
  });

  // ═══ stats ══════════════════════════════════════════════════════════════

  describe('stats', () => {
    it('returns aggregated stats', async () => {
      (prisma.tasks.groupBy as jest.Mock)
        .mockResolvedValueOnce([{ status: 'success', _count: { _all: 5 } }])
        .mockResolvedValueOnce([{ type: 'image', _count: { _all: 5 } }]);
      (prisma.tasks.count as jest.Mock).mockResolvedValue(5);

      const result = await service.stats();

      expect(result.total).toBe(5);
      expect(result.by_status.success).toBe(5);
      expect(result.by_type.image).toBe(5);
      expect(result.last_24h).toBeDefined();
    });
  });

  // ═══ queueStatus ════════════════════════════════════════════════════════

  describe('queueStatus', () => {
    it('returns BullMQ counts when Redis is up', async () => {
      (queueSvc.jobCounts as jest.Mock).mockResolvedValue({
        waiting: 2, active: 1, completed: 10, failed: 0, delayed: 0,
      });
      (queueSvc.ping as jest.Mock).mockResolvedValue(true);

      const result = await service.queueStatus();

      expect(result.waiting).toBe(2);
      expect(result.active).toBe(1);
      expect(result.redis_connected).toBe(true);
    });

    it('returns zeros when Redis is down', async () => {
      (queueSvc.jobCounts as jest.Mock).mockRejectedValue(new Error('ECONNREFUSED'));

      const result = await service.queueStatus();

      expect(result.waiting).toBe(0);
      expect(result.redis_connected).toBe(false);
    });
  });

  // ═══ getById ════════════════════════════════════════════════════════════

  describe('getById', () => {
    it('returns task by primary key', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow());

      const result = await service.getById('task-1');

      expect(result.id).toBe('task-1');
    });

    it('falls back to provider_task_id when PK not found', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.tasks.findFirst as jest.Mock).mockResolvedValue(taskRow({ id: 'task-2' }));

      const result = await service.getById('sync-abc');

      expect(result.id).toBe('task-2');
      expect(prisma.tasks.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { provider_task_id: 'sync-abc' } }),
      );
    });

    it('throws NotFoundException when task not found', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(null);
      (prisma.tasks.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.getById('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ═══ retry ══════════════════════════════════════════════════════════════

  describe('retry', () => {
    it('re-enqueues a failed task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'failed' }));
      (prisma.tasks.update as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));

      const result = await service.retry('task-1');

      expect(result.status).toBe('pending');
      expect(prisma.tasks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'pending', retry_count: 0, error: null }),
        }),
      );
      expect(queueSvc.getQueue().add).toHaveBeenCalled();
    });

    it('re-enqueues a timeout task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'timeout' }));
      (prisma.tasks.update as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));

      await service.retry('task-1');

      expect(prisma.tasks.update).toHaveBeenCalled();
    });

    it('re-enqueues a cancelled task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'cancelled' }));
      (prisma.tasks.update as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));

      await service.retry('task-1');

      expect(prisma.tasks.update).toHaveBeenCalled();
    });

    it('throws NotFoundException for missing task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.retry('missing')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException for non-retryable status', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'success' }));

      await expect(service.retry('task-1')).rejects.toThrow(BadRequestException);
    });

    it('does not throw when enqueue fails (best-effort)', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'failed' }));
      (prisma.tasks.update as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));
      (queueSvc.getQueue().add as jest.Mock).mockRejectedValue(new Error('Redis down'));

      const result = await service.retry('task-1');

      expect(result.status).toBe('pending');
    });
  });

  // ═══ hardDelete ═════════════════════════════════════════════════════════

  describe('hardDelete', () => {
    it('removes BullMQ job then deletes the task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow());

      await service.hardDelete('task-1');

      expect(queueSvc.getQueue().getJob).toHaveBeenCalledWith('task-1');
      expect(prisma.tasks.delete).toHaveBeenCalledWith({ where: { id: 'task-1' } });
    });

    it('throws NotFoundException for missing task', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(service.hardDelete('missing')).rejects.toThrow(NotFoundException);
    });
  });

  // ═══ batchRetry ═════════════════════════════════════════════════════════

  describe('batchRetry', () => {
    it('retries multiple failed tasks', async () => {
      (prisma.tasks.findUnique as jest.Mock)
        .mockResolvedValueOnce(taskRow({ id: 't1', status: 'failed' }))
        .mockResolvedValueOnce(taskRow({ id: 't2', status: 'timeout' }));
      (prisma.tasks.update as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));

      const result = await service.batchRetry(['t1', 't2']);

      expect(result.retried).toEqual(['t1', 't2']);
      expect(result.failed).toHaveLength(0);
      expect(result.success_count).toBe(2);
    });

    it('reports failures for missing or non-retryable tasks', async () => {
      (prisma.tasks.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(taskRow({ id: 't2', status: 'success' }));

      const result = await service.batchRetry(['missing', 't2']);

      expect(result.retried).toHaveLength(0);
      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].reason).toBe('Task not found');
      expect(result.failed[1].reason).toContain('Cannot retry');
    });
  });

  // ═══ batchCancel ════════════════════════════════════════════════════════

  describe('batchCancel', () => {
    it('cancels pending/processing/retrying tasks', async () => {
      (prisma.tasks.findUnique as jest.Mock)
        .mockResolvedValueOnce(taskRow({ id: 't1', status: 'pending' }))
        .mockResolvedValueOnce(taskRow({ id: 't2', status: 'processing' }));

      const result = await service.batchCancel(['t1', 't2']);

      expect(result.cancelled).toEqual(['t1', 't2']);
      expect(result.success_count).toBe(2);
      expect(prisma.tasks.update).toHaveBeenCalledTimes(2);
    });

    it('reports failures for non-cancellable statuses', async () => {
      (prisma.tasks.findUnique as jest.Mock)
        .mockResolvedValueOnce(taskRow({ id: 't1', status: 'success' }));

      const result = await service.batchCancel(['t1']);

      expect(result.cancelled).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
    });

    it('removes BullMQ jobs before cancelling', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(taskRow({ status: 'pending' }));

      await service.batchCancel(['task-1']);

      expect(queueSvc.getQueue().getJob).toHaveBeenCalledWith('task-1');
    });
  });

  // ═══ batchDelete ════════════════════════════════════════════════════════

  describe('batchDelete', () => {
    it('hard-deletes tasks after removing BullMQ jobs', async () => {
      (prisma.tasks.findUnique as jest.Mock)
        .mockResolvedValueOnce(taskRow({ id: 't1' }))
        .mockResolvedValueOnce(taskRow({ id: 't2' }));

      const result = await service.batchDelete(['t1', 't2']);

      expect(result.deleted).toEqual(['t1', 't2']);
      expect(result.success_count).toBe(2);
      expect(prisma.tasks.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['t1', 't2'] } } });
    });

    it('reports missing tasks as failures', async () => {
      (prisma.tasks.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await service.batchDelete(['missing']);

      expect(result.deleted).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
    });
  });

  // ═══ cleanupCompleted ══════════════════════════════════════════════════

  describe('cleanupCompleted', () => {
    it('deletes completed tasks older than N days', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([
        { id: 't1' },
        { id: 't2' },
      ]);
      (prisma.tasks.deleteMany as jest.Mock).mockResolvedValue({ count: 2 });

      const result = await service.cleanupCompleted(30);

      expect(result.deleted_count).toBe(2);
      expect(result.older_than_days).toBe(30);
      expect(prisma.tasks.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['t1', 't2'] } } });
    });

    it('returns 0 when no stale tasks found', async () => {
      (prisma.tasks.findMany as jest.Mock).mockResolvedValue([]);

      const result = await service.cleanupCompleted(7);

      expect(result.deleted_count).toBe(0);
    });
  });
});
