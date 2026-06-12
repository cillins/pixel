import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { ConfigService } from '@nestjs/config';

/**
 * Thin wrapper around the BullMQ `generation` queue.
 *
 * The queue and worker lifecycle are managed by `@nestjs/bullmq`
 * (see `tasks.module.ts`). This service exposes queue operations
 * (add, getJob, jobCounts, ping) for `TasksService`, `AdminTasksService`,
 * and `HealthService`.
 */
@Injectable()
export class TasksQueueService {
  private readonly logger = new Logger(TasksQueueService.name);
  private redis: IORedis | null = null;

  constructor(
    @InjectQueue('generation') private readonly queue: Queue,
    private readonly config: ConfigService,
  ) {}

  getQueue(): Queue {
    return this.queue;
  }

  async ping(): Promise<boolean> {
    try {
      const redis = this.getRedis();
      const pong = await redis.ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  async jobCounts(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  }> {
    const counts = await this.queue.getJobCounts(
      'waiting',
      'active',
      'completed',
      'failed',
      'delayed',
    );
    return {
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
      delayed: counts.delayed ?? 0,
    };
  }

  /**
   * Lazy Redis connection for health-check pings. Created on first use
   * so we don't need a separate connection when Redis is unreachable.
   */
  private getRedis(): IORedis {
    if (!this.redis) {
      const url = this.config.get<string>('REDIS_URL', 'redis://localhost:6379');
      this.redis = new IORedis(url, {
        maxRetriesPerRequest: null,
        enableReadyCheck: false,
      });
      this.redis.on('error', (err) => {
        this.logger.warn(`Redis ping connection error: ${err.message}`);
      });
    }
    return this.redis;
  }
}
