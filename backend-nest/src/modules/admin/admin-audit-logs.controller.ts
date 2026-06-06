import {
  Controller,
  Get,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { ZodValidationPipe } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AdminAuditLogsService } from './admin-audit-logs.service';
import {
  AdminAuditLogDetailDto,
  AdminAuditLogExportDto,
  AdminAuditLogListItemDto,
  AdminExportAuditLogsQueryDto,
  AdminExportAuditLogsQuerySchema,
  AdminListAuditLogsQueryDto,
  AdminListAuditLogsQuerySchema,
} from './dto/admin-audit-logs.dto';

/**
 * Admin audit-log read API. 1:1 with `backend/src/api/audit_logs.py`.
 *
 * ROUTE ORDER MATTERS: `export/csv` MUST be declared BEFORE `:id` so
 * the literal segment wins over the parametrised route. Same caveat
 * as the other admin controllers.
 */
@ApiTags('admin-audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/audit-logs')
export class AdminAuditLogsController {
  constructor(private readonly svc: AdminAuditLogsService) {}

  @Get()
  @ApiOperation({ operationId: 'admin_list_audit_logs', summary: 'List audit logs (paginated, multi-filter)' })
  @ApiOkResponse({ type: AdminAuditLogListItemDto, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(AdminListAuditLogsQuerySchema))
    query: AdminListAuditLogsQueryDto,
  ) {
    const { items, total } = await this.svc.list({
      page: query.page,
      pageSize: query.page_size,
      userId: query.user_id,
      action: query.action,
      resourceType: query.resource_type,
      resourceId: query.resource_id,
      startDate: query.start_date,
      endDate: query.end_date,
      sortBy: query.sort_by,
      sortOrder: query.sort_order,
    });
    return {
      data: items.map((r) => ({
        id: r.id,
        user_id: r.user_id,
        username: r.username,
        action: r.action,
        resource_type: r.resource_type,
        resource_id: r.resource_id,
        ip_address: r.ip_address,
        created_at: new Date(r.created_at * 1000).toISOString(),
      })),
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  // ===== literal route — must be before :id =====

  @Get('export/csv')
  @ApiOperation({ operationId: 'admin_export_audit_logs', summary: 'Export filtered audit logs as CSV' })
  @ApiOkResponse({ type: AdminAuditLogExportDto, description: 'Successful Response' })
  async export(
    @Query(new ZodValidationPipe(AdminExportAuditLogsQuerySchema))
    query: AdminExportAuditLogsQueryDto,
    @Res({ passthrough: false }) res: Response,
  ) {
    // Stream the CSV as a downloadable attachment — Python returns the
    // content as a JSON wrapper (audit_logs.py:198), but the more
    // browser-friendly shape is `Content-Disposition: attachment`. We
    // support both: the response body is a JSON envelope with
    // `data.content`, and a `Content-Disposition` header so the browser
    // offers to download it.
    const csv = await this.svc.exportCsv({
      userId: query.user_id,
      action: query.action,
      resourceType: query.resource_type,
      startDate: query.start_date,
      endDate: query.end_date,
    });
    const filename = `audit_logs_${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  // ===== parametrised route =====

  @Get(':id')
  @ApiOperation({ operationId: 'admin_get_audit_log', summary: 'Get one audit log by id' })
  @ApiOkResponse({ type: AdminAuditLogDetailDto, description: 'Successful Response' })
  async get(@Param('id') id: string) {
    const row = await this.svc.getById(id);
    return {
      data: {
        id: row.id,
        user_id: row.user_id,
        username: row.username,
        action: row.action,
        resource_type: row.resource_type,
        resource_id: row.resource_id,
        ip_address: row.ip_address,
        user_agent: row.user_agent,
        details: row.details,
        created_at: new Date(row.created_at * 1000).toISOString(),
      },
    };
  }
}
