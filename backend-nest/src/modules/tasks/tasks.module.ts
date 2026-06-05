import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
// ProvidersModule is @Global, so we don't strictly need to import it here,
// but doing so makes the dependency explicit and keeps the module graph
// readable.
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TasksRepository } from './tasks.repository';
import { TasksQueueService } from './tasks.queue';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [TasksController],
  providers: [TasksService, TasksRepository, TasksQueueService],
  exports: [TasksService, TasksRepository, TasksQueueService],
})
export class TasksModule {}
