import { Controller, Get, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { AdminService } from './admin.service';
import {
  ActivityQueryDto,
  ActivityQuerySchema,
  DashboardActivityItemDto,
  DashboardStatsDto,
  DashboardSystemDto,
} from './dto/admin.dto';

@ApiTags('admin-dashboard')
@Roles('superuser')
@Controller('v1/admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  @ApiOperation({ operationId: 'admin_dashboard_stats', summary: 'Counts of users + projects' })
  @ApiOkResponse({ type: DashboardStatsDto, description: 'Successful Response' })
  async stats() {
    return { data: await this.admin.getDashboardStats() };
  }

  @Get('system')
  @ApiOperation({ operationId: 'admin_dashboard_system', summary: 'Process + memory snapshot' })
  @ApiOkResponse({ type: DashboardSystemDto, description: 'Successful Response' })
  async system() {
    return {
      data: {
        node_version: process.version,
        uptime_seconds: process.uptime(),
        memory: process.memoryUsage(),
        pid: process.pid,
        platform: process.platform,
      },
    };
  }

  @Get('activity')
  @ApiOperation({ operationId: 'admin_dashboard_activity', summary: 'Recent users + projects merged' })
  @ApiOkResponse({ type: DashboardActivityItemDto, description: 'Successful Response' })
  async activity(
    @Query(new ZodValidationPipe(ActivityQuerySchema)) query: ActivityQueryDto,
  ) {
    return { data: await this.admin.getRecentActivity(query.limit) };
  }
}
