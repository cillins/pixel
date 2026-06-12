import { Controller, Get, Header, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ResponseModel } from '../../common/dto/response.dto';
import { Public } from '../../common/decorators/public.decorator';
import { MetricsService } from '../../observability/metrics';
import { TasksQueueService } from '../tasks/tasks.queue';
import { ModelConfigService } from '../config/model-config.service';

@ApiTags('health')
@Public()
@Controller()
export class MetricsController {
  private readonly startTime = Date.now();

  constructor(
    private readonly metrics: MetricsService,
    private readonly tasksQueue: TasksQueueService,
    private readonly modelConfig: ModelConfigService,
  ) {}

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @ApiOperation({ operationId: 'prometheus_metrics', summary: 'Prometheus Metrics' })
  @ApiOkResponse({ description: 'Prometheus exposition format' })
  async prometheusMetrics(@Res() res: Response): Promise<void> {
    const body = await this.metrics.registry.metrics();
    res.send(body);
  }

  @Get('metrics/system')
  @ApiOperation({ operationId: 'system_metrics', summary: 'System metrics (envelope)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  systemMetrics() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('metrics/tasks')
  @ApiOperation({ operationId: 'task_metrics', summary: 'Task manager metrics' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async taskMetrics() {
    try {
      const counts = await this.tasksQueue.jobCounts();
      return { data: counts };
    } catch (err) {
      return { code: 500, message: 'Failed to get task metrics', data: { error: (err as Error).message } };
    }
  }

  @Get('metrics/models')
  @ApiOperation({ operationId: 'model_metrics', summary: 'Model service metrics' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  modelMetrics() {
    try {
      const grouped = this.modelConfig.listModels();
      const allModels: Array<{
        id: string;
        name: string;
        type: string;
        provider: string;
        enabled: boolean;
      }> = [];

      for (const [type, models] of Object.entries(grouped)) {
        for (const [id, model] of Object.entries(models)) {
          allModels.push({
            id,
            name: model.name,
            type,
            provider: model.provider,
            enabled: model.enabled ?? true,
          });
        }
      }

      return {
        data: {
          summary: { total: allModels.length, healthy: allModels.length, unhealthy: 0 },
          models: allModels,
        },
      };
    } catch (err) {
      return { code: 500, message: 'Failed to get model metrics', data: { error: (err as Error).message } };
    }
  }

  @Get('debug/info')
  @ApiOperation({ operationId: 'debug_info', summary: 'Debug information (development only)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  debugInfo() {
    return {
      data: {
        environment: process.env.NODE_ENV || 'development',
        node_version: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime_seconds: Math.floor((Date.now() - this.startTime) / 1000),
        start_time: new Date(this.startTime).toISOString(),
        pid: process.pid,
        memory_usage: process.memoryUsage(),
      },
    };
  }
}
