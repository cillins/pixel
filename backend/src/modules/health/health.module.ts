import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';
import { MetricsController } from './metrics.controller';
import { TasksModule } from '../tasks/tasks.module';
import { ConfigModule } from '../config/config.module';

@Module({
  imports: [TasksModule, ConfigModule],
  controllers: [HealthController, MetricsController],
  providers: [HealthService],
})
export class HealthModule {}
