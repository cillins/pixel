import { Injectable, Logger } from '@nestjs/common';
import { TasksQueueService } from '../tasks/tasks.queue';
import { CacheService } from '../../common/cache';

export interface BasicHealth {
  status: string;
  service: string;
  timestamp: string;
  uptime_seconds: number;
}

export interface LivenessHealth {
  status: string;
}

export type ComponentStatus = 'ready' | 'not_ready';

export interface ReadinessHealth {
  status: string;
  components: Record<string, ComponentStatus | string>;
}

export interface ComponentHealth {
  status: string;
  message?: string;
  latency_ms?: number;
  [key: string]: unknown;
}

export interface DetailedHealth {
  status: string;
  timestamp: string;
  uptime_seconds: number;
  components: Record<string, ComponentHealth>;
}

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);
  private readonly startTime = Date.now();
  private readonly serviceName = 'Pixel Backend';

  constructor(
    private readonly tasksQueue: TasksQueueService,
    private readonly cache: CacheService,
  ) {}

  getBasicHealth(): BasicHealth {
    return {
      status: 'healthy',
      service: this.serviceName,
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  getLiveness(): LivenessHealth {
    return { status: 'alive' };
  }

  /**
   * Readiness probe — checks downstream dependencies.
   *
   * Phase 3 wires the real checks:
   *   - redis: TasksQueueService.ping() (PING → PONG)
   *   - task_manager: TasksQueueService.jobCounts() (queue depth probe)
   *
   * If either check fails the overall status is 'not_ready' (matches
   * Python's 1008 code shape), but the response is still 200 so a probe
   * can distinguish "process up" from "deps down" via the body.
   */
  async getReadiness(): Promise<ReadinessHealth> {
    const [redis, taskManager] = await Promise.all([
      this.checkRedisStatus(),
      this.checkTaskManagerStatus(),
    ]);
    const allReady = redis === 'ready' && taskManager === 'ready';
    return {
      status: allReady ? 'ready' : 'not_ready',
      components: {
        redis,
        task_manager: taskManager,
      },
    };
  }

  /**
   * Detailed health — per-component status with latency + metadata.
   *
   * Phase 3 wires real probes for redis and task_manager. database and
   * model_registry remain stubs until later phases (PrismaService is now
   * available via DI — a `$queryRaw` ping can be wired here).
   */
  async getDetailedHealth(): Promise<DetailedHealth> {
    const [redis, taskManager] = await Promise.all([
      this.checkRedisDetailed(),
      this.checkTaskManagerDetailed(),
    ]);
    const allUp = redis.status === 'up' && taskManager.status === 'up';
    return {
      status: allUp ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor((Date.now() - this.startTime) / 1000),
      components: {
        database: { status: 'healthy', message: 'stub — wire Prisma in a later phase' },
        redis,
        task_manager: taskManager,
        model_registry: { status: 'healthy', total_models: 0 },
        cache: {
          status: this.cache.isRedis ? 'up' : 'memory_fallback',
          ...this.cache.getStats(),
        },
      },
    };
  }

  private async checkRedisStatus(): Promise<ComponentStatus> {
    try {
      return (await this.tasksQueue.ping()) ? 'ready' : 'not_ready';
    } catch (err) {
      this.logger.warn(`redis ping failed: ${(err as Error).message}`);
      return 'not_ready';
    }
  }

  private async checkTaskManagerStatus(): Promise<ComponentStatus> {
    try {
      await this.tasksQueue.jobCounts();
      return 'ready';
    } catch (err) {
      this.logger.warn(`queue depth probe failed: ${(err as Error).message}`);
      return 'not_ready';
    }
  }

  private async checkRedisDetailed(): Promise<ComponentHealth> {
    const t0 = Date.now();
    try {
      const ok = await this.tasksQueue.ping();
      return {
        status: ok ? 'up' : 'down',
        latency_ms: Date.now() - t0,
      };
    } catch (err) {
      return {
        status: 'down',
        latency_ms: Date.now() - t0,
        error: (err as Error).message,
      };
    }
  }

  private async checkTaskManagerDetailed(): Promise<ComponentHealth> {
    try {
      const counts = await this.tasksQueue.jobCounts();
      return {
        status: 'up',
        ...counts,
      };
    } catch (err) {
      return {
        status: 'down',
        error: (err as Error).message,
      };
    }
  }
}
