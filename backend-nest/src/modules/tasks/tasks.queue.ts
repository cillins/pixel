import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import IORedis, { Redis } from 'ioredis';
import { Queue, Worker, QueueEvents } from 'bullmq';
import { processGenerationJob } from './tasks.processor';
import { TasksRepository } from './tasks.repository';
import { ProviderExecutor } from '../providers/executor';
import { StorageService } from '../storage/storage.service';

const QUEUE_NAME = 'generation';

@Injectable()
export class TasksQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TasksQueueService.name);
  private redis!: Redis;
  private queue!: Queue;
  private worker!: Worker;
  private events!: QueueEvents;

  constructor(
    private readonly repo: TasksRepository,
    private readonly executor: ProviderExecutor,
    private readonly storage: StorageService,
  ) {}

  onModuleInit(): void {
    const connection = this.makeConnection();
    this.redis = connection;

    this.queue = new Queue(QUEUE_NAME, {
      connection,
      defaultJobOptions: {
        attempts: 1, // we do retry bookkeeping on the row; BullMQ's auto-retry
                     // is left at 1 to avoid double-counting. To re-enable
                     // BullMQ retries, bump this and handle the onFailed hook.
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });

    this.worker = new Worker(
      QUEUE_NAME,
      (job) => processGenerationJob(job, this.repo, this.executor, this.storage),
      { connection, concurrency: 5 },
    );
    this.worker.on('failed', (job, err) => {
      this.logger.error(
        `job ${job?.id ?? '?'} failed: ${err.message}`,
        err.stack,
      );
    });
    this.worker.on('completed', (job) => {
      this.logger.log(`job ${job.id} completed`);
    });

    this.events = new QueueEvents(QUEUE_NAME, { connection });
    this.logger.log(`BullMQ queue "${QUEUE_NAME}" initialised`);
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.worker?.close();
    } catch (e) {
      this.logger.warn(`worker.close error: ${(e as Error).message}`);
    }
    try {
      await this.queue?.close();
    } catch (e) {
      this.logger.warn(`queue.close error: ${(e as Error).message}`);
    }
    try {
      await this.events?.close();
    } catch (e) {
      this.logger.warn(`events.close error: ${(e as Error).message}`);
    }
    try {
      await this.redis?.quit();
    } catch {
      // already closed
    }
  }

  getQueue(): Queue {
    return this.queue;
  }

  async ping(): Promise<boolean> {
    const pong = await this.redis.ping();
    return pong === 'PONG';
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

  private makeConnection(): Redis {
    const url = process.env.REDIS_URL ?? 'redis://localhost:6379';
    return new IORedis(url, {
      maxRetriesPerRequest: null, // BullMQ requirement
      enableReadyCheck: false,
    });
  }
}
