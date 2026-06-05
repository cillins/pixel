import { Controller, Get, Header, Res } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { ResponseModel } from '../../common/dto/response.dto';
import { Public } from '../../common/decorators/public.decorator';
import { MetricsService } from '../../observability/metrics';

@ApiTags('health')
@Public()
@Controller()
export class MetricsController {
  constructor(private readonly metrics: MetricsService) {}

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
}
