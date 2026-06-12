import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TasksRepository } from './tasks.repository';
import { TasksQueueService } from './tasks.queue';
import { GenerationProcessor } from './tasks.processor';

@Module({
  imports: [
    AuthModule,
    StorageModule,
    // ── BullMQ root: Redis connection from ConfigService ─────────────
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        connection: {
          url: cfg.get<string>('REDIS_URL', 'redis://localhost:6379'),
          maxRetriesPerRequest: null as unknown as undefined, // BullMQ requirement
        },
      }),
    }),
    // ── Register the generation queue ─────────────────────────────────
    BullModule.registerQueue({
      name: 'generation',
      defaultJobOptions: {
        attempts: 1, // we do retry bookkeeping on the row; BullMQ's auto-retry
                     // is left at 1 to avoid double-counting.
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    }),
  ],
  controllers: [TasksController],
  providers: [
    TasksService,
    TasksRepository,
    TasksQueueService,
    GenerationProcessor,
  ],
  exports: [TasksService, TasksRepository, TasksQueueService, BullModule],
})
export class TasksModule {}
