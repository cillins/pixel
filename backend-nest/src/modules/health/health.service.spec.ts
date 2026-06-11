import { HealthService } from './health.service';
import { TasksQueueService } from '../tasks/tasks.queue';
import { CacheService } from '../../common/cache/cache.service';

// ── Helpers ──────────────────────────────────────────────────────────────

function createMockQueueSvc(): jest.Mocked<TasksQueueService> {
  return {
    getQueue: jest.fn(),
    ping: jest.fn().mockResolvedValue(true),
    jobCounts: jest.fn().mockResolvedValue({
      waiting: 2, active: 1, completed: 10, failed: 0, delayed: 0,
    }),
  } as unknown as jest.Mocked<TasksQueueService>;
}

function createMockCache(): jest.Mocked<CacheService> {
  return {
    isRedis: true,
    getStats: jest.fn().mockReturnValue({
      hits: 100, misses: 10, sets: 50, deletes: 5, evictions: 0, hitRate: 0.91,
    }),
  } as unknown as jest.Mocked<CacheService>;
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('HealthService', () => {
  let service: HealthService;
  let queueSvc: jest.Mocked<TasksQueueService>;
  let cache: jest.Mocked<CacheService>;

  beforeEach(() => {
    queueSvc = createMockQueueSvc();
    cache = createMockCache();
    service = new HealthService(queueSvc, cache);
  });

  // ═══ getBasicHealth ═════════════════════════════════════════════════════

  describe('getBasicHealth', () => {
    it('returns healthy status with uptime', () => {
      const result = service.getBasicHealth();

      expect(result.status).toBe('healthy');
      expect(result.service).toBe('Pixel Backend');
      expect(result.uptime_seconds).toBeGreaterThanOrEqual(0);
      expect(result.timestamp).toBeDefined();
    });
  });

  // ═══ getLiveness ════════════════════════════════════════════════════════

  describe('getLiveness', () => {
    it('returns alive status', () => {
      const result = service.getLiveness();

      expect(result.status).toBe('alive');
    });
  });

  // ═══ getReadiness ═══════════════════════════════════════════════════════

  describe('getReadiness', () => {
    it('returns ready when all components are up', async () => {
      const result = await service.getReadiness();

      expect(result.status).toBe('ready');
      expect(result.components.redis).toBe('ready');
      expect(result.components.task_manager).toBe('ready');
    });

    it('returns not_ready when Redis is down', async () => {
      (queueSvc.ping as jest.Mock).mockResolvedValue(false);

      const result = await service.getReadiness();

      expect(result.status).toBe('not_ready');
      expect(result.components.redis).toBe('not_ready');
      expect(result.components.task_manager).toBe('ready');
    });

    it('returns not_ready when task manager is down', async () => {
      (queueSvc.jobCounts as jest.Mock).mockRejectedValue(new Error('queue error'));

      const result = await service.getReadiness();

      expect(result.status).toBe('not_ready');
      expect(result.components.redis).toBe('ready');
      expect(result.components.task_manager).toBe('not_ready');
    });

    it('returns not_ready when both are down', async () => {
      (queueSvc.ping as jest.Mock).mockResolvedValue(false);
      (queueSvc.jobCounts as jest.Mock).mockRejectedValue(new Error('down'));

      const result = await service.getReadiness();

      expect(result.status).toBe('not_ready');
    });
  });

  // ═══ getDetailedHealth ══════════════════════════════════════════════════

  describe('getDetailedHealth', () => {
    it('returns healthy when all components are up', async () => {
      const result = await service.getDetailedHealth();

      expect(result.status).toBe('healthy');
      expect(result.components.redis.status).toBe('up');
      expect(result.components.redis.latency_ms).toBeDefined();
      expect(result.components.task_manager.status).toBe('up');
      expect(result.components.cache.status).toBe('up');
      expect(result.components.database.status).toBe('healthy');
    });

    it('returns degraded when Redis is down', async () => {
      (queueSvc.ping as jest.Mock).mockRejectedValue(new Error('ECONNREFUSED'));

      const result = await service.getDetailedHealth();

      expect(result.status).toBe('degraded');
      expect(result.components.redis.status).toBe('down');
      expect(result.components.redis.error).toBe('ECONNREFUSED');
    });

    it('returns degraded when task manager is down', async () => {
      (queueSvc.jobCounts as jest.Mock).mockRejectedValue(new Error('queue error'));

      const result = await service.getDetailedHealth();

      expect(result.status).toBe('degraded');
      expect(result.components.task_manager.status).toBe('down');
      expect(result.components.task_manager.error).toBe('queue error');
    });

    it('includes cache stats', async () => {
      const result = await service.getDetailedHealth();

      expect(result.components.cache.hits).toBe(100);
      expect(result.components.cache.hitRate).toBe(0.91);
    });

    it('reports memory_fallback when cache is not Redis', async () => {
      (cache as any).isRedis = false;

      const result = await service.getDetailedHealth();

      expect(result.components.cache.status).toBe('memory_fallback');
    });
  });
});
