import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResponseModel } from '../../common/dto/response.dto';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('health')
  @ApiOperation({ operationId: 'health_check', summary: 'Health Check' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  check() {
    return this.health.getBasicHealth();
  }

  @Get('health/live')
  @ApiOperation({ operationId: 'liveness_probe', summary: 'Liveness Probe' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  live() {
    return this.health.getLiveness();
  }

  @Get('health/ready')
  @ApiOperation({ operationId: 'readiness_probe', summary: 'Readiness Probe' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  ready() {
    return this.health.getReadiness();
  }

  @Get('health/detailed')
  @ApiOperation({ operationId: 'detailed_health_check', summary: 'Detailed Health Check' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  detailed() {
    return this.health.getDetailedHealth();
  }
}
