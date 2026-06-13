import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TasksRepository } from './tasks.repository';
import { TasksQueueService } from './tasks.queue';
import { StorageService } from '../storage/storage.service';

// Mock repositories
function createMockRepo(): jest.Mocked<TasksRepository> {
  return {
    create: jest.fn().mockImplementation(async (args) => ({
      id: args.id,
      type: args.type,
      model: args.model,
      provider: args.provider,
      params: args.params,
      status: 'pending',
      user_id: args.userId ?? null,
      project_id: args.projectId ?? null,
      retry_count: 0,
      max_retries: args.maxRetries ?? 3,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
    })),
    findById: jest.fn().mockResolvedValue(null),
    list: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    stats: jest.fn().mockResolvedValue({ total: 0, by_status: {}, by_type: {} }),
    markFailed: jest.fn().mockResolvedValue(undefined),
    markCancelled: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<TasksRepository>;
}

function createMockQueueService(): jest.Mocked<TasksQueueService> {
  const mockJob = {
    id: 'job-1',
    remove: jest.fn().mockResolvedValue(undefined),
  };
  return {
    getQueue: jest.fn().mockReturnValue({
      add: jest.fn().mockResolvedValue(mockJob),
      getJob: jest.fn().mockResolvedValue(mockJob),
    }),
  } as unknown as jest.Mocked<TasksQueueService>;
}

function createMockStorageService(): jest.Mocked<StorageService> {
  return {
    decrementRefCountBatch: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<StorageService>;
}

describe('TasksService', () => {
  let service: TasksService;
  let repo: jest.Mocked<TasksRepository>;
  let queueSvc: jest.Mocked<TasksQueueService>;
  let storage: jest.Mocked<StorageService>;

  beforeEach(() => {
    repo = createMockRepo();
    queueSvc = createMockQueueService();
    storage = createMockStorageService();
    service = new TasksService(repo, queueSvc, storage);
  });

  describe('create', () => {
    it('creates a task and enqueues a job', async () => {
      const dto = {
        type: 'image' as const,
        model: 'dashscope/qwen-image',
        params: { prompt: 'A cat' },
        priority: 5,
      };

      const result = await service.create(dto, 'user-1');

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'image',
          model: 'dashscope/qwen-image',
          provider: 'dashscope',
        }),
      );
      expect(queueSvc.getQueue().add).toHaveBeenCalledWith(
        'generate',
        expect.objectContaining({ type: 'image' }),
        expect.any(Object),
      );
    });

    it('throws BadRequestException for invalid model format', async () => {
      const dto = {
        type: 'image' as const,
        model: 'invalid-no-slash',
        params: {},
        priority: 5,
      };

      await expect(service.create(dto, 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('marks task as failed if enqueue fails', async () => {
      (queueSvc.getQueue().add as jest.Mock).mockRejectedValue(
        new Error('Redis down'),
      );

      await expect(
        service.create({ type: 'image', model: 'dashscope/qwen-image', params: {}, priority: 5 }, 'user-1'),
      ).rejects.toThrow();

      expect(repo.markFailed).toHaveBeenCalled();
    });
  });

  describe('getById', () => {
    it('returns task when found and user matches', async () => {
      repo.findById.mockResolvedValue({
        id: 'task-1',
        user_id: 'user-1',
        status: 'pending',
      } as any);

      const result = await service.getById('task-1', 'user-1');

      expect(result.id).toBe('task-1');
    });

    it('throws NotFoundException when task not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.getById('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when user does not own task', async () => {
      repo.findById.mockResolvedValue({
        id: 'task-1',
        user_id: 'other-user',
      } as any);

      await expect(service.getById('task-1', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('list', () => {
    it('returns paginated tasks', async () => {
      repo.list.mockResolvedValue({
        items: [
          { id: 'task-1', type: 'image', status: 'success', created_at: Date.now() / 1000, updated_at: Date.now() / 1000, model: null, provider: null, params: null, provider_task_id: null, result: null, error: null, retry_count: 0, max_retries: 3, started_at: null, completed_at: null, user_id: null, project_id: null, deleted_at: null },
          { id: 'task-2', type: 'video', status: 'pending', created_at: Date.now() / 1000, updated_at: Date.now() / 1000, model: null, provider: null, params: null, provider_task_id: null, result: null, error: null, retry_count: 0, max_retries: 3, started_at: null, completed_at: null, user_id: null, project_id: null, deleted_at: null },
        ],
        total: 2,
      });

      const result = await service.list(
        { page: 1, page_size: 10 },
        'user-1',
      );

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('stats', () => {
    it('returns task statistics', async () => {
      repo.stats.mockResolvedValue({
        total: 10,
        last_24h: 5,
        by_status: { success: 5, failed: 3, pending: 2 },
        by_type: { image: 7, video: 3 },
      });

      const result = await service.stats('user-1');

      expect(result.total).toBe(10);
      expect(result.by_status.success).toBe(5);
    });
  });

  describe('cancel', () => {
    it('cancels a pending task', async () => {
      repo.findById.mockResolvedValue({
        id: 'task-1',
        user_id: 'user-1',
        status: 'pending',
      } as any);
      repo.markCancelled.mockResolvedValue(undefined);

      const result = await service.cancel('task-1', 'user-1');

      expect(repo.markCancelled).toHaveBeenCalledWith('task-1');
    });

    it('throws BadRequestException for terminal state', async () => {
      repo.findById.mockResolvedValue({
        id: 'task-1',
        user_id: 'user-1',
        status: 'success',
      } as any);

      await expect(service.cancel('task-1', 'user-1')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('throws NotFoundException for non-existent task', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.cancel('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when user does not own task', async () => {
      repo.findById.mockResolvedValue({
        id: 'task-1',
        user_id: 'other-user',
        status: 'pending',
      } as any);

      await expect(service.cancel('task-1', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
