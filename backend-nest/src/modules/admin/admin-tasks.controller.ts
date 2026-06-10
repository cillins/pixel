import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { AdminAuditService } from './admin-audit.service';
import { AdminTasksService } from './admin-tasks.service';
import {
  AdminBatchTaskIdsDto,
  AdminBatchTaskIdsSchema,
  AdminCleanupCompletedDto,
  AdminCleanupCompletedSchema,
  AdminListTasksQueryDto,
  AdminListTasksQuerySchema,
  AdminTaskBatchResultDto,
  AdminTaskCleanupResponseDto,
  AdminTaskDeleteResponseDto,
  AdminTaskListItemDto,
  AdminTaskQueueStatusDto,
  AdminTaskRetryResponseDto,
  AdminTaskStatsDto,
} from './dto/admin-tasks.dto';

/**
 * Admin tasks controller — 1:1 with `backend/src/api/admin/tasks.py`.
 *
 * ROUTE ORDER MATTERS: `stats`, `queue`, and `batch-*` literals MUST be
 * declared BEFORE the `:id` parametrised route. NestJS / path-to-regexp
 * evaluates routes in registration order and would otherwise interpret
 * "stats" / "queue" as a task id. The user-side `tasks.controller.ts`
 * carries the same caveat (see comment there at line 69).
 */
@ApiTags('admin-tasks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('superuser')
@Controller('v1/admin/tasks')
export class AdminTasksController {
  constructor(
    private readonly admin: AdminTasksService,
    private readonly audit: AdminAuditService,
  ) {}

  @Get()
  @ApiOperation({ operationId: 'admin_list_tasks', summary: 'List all tasks (no user scope)' })
  @ApiOkResponse({ type: AdminTaskListItemDto, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(AdminListTasksQuerySchema)) query: AdminListTasksQueryDto,
  ) {
    const { items, total } = await this.admin.list({
      page: query.page,
      pageSize: query.page_size,
      type: query.task_type,
      status: query.status,
      userId: query.user_id,
      projectId: query.project_id,
    });
    return {
      data: items.map((t) => this.toListItem(t)),
      meta: {
        page: query.page,
        page_size: query.page_size,
        total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  // ===== literal routes — declared before :id =====
  // path-to-regexp matches in registration order; "stats" / "queue" /
  // "batch-*" must win over the `:id` catch-all below.

  // ===== literal routes — declared before :id =====

  @Get('stats')
  @ApiOperation({ operationId: 'admin_get_task_stats', summary: 'Global task aggregate' })
  @ApiOkResponse({ type: AdminTaskStatsDto, description: 'Successful Response' })
  async stats() {
    return { data: await this.admin.stats() };
  }

  @Get('queue')
  @ApiOperation({ operationId: 'admin_get_task_queue', summary: 'BullMQ queue status (waiting/active/etc)' })
  @ApiOkResponse({ type: AdminTaskQueueStatusDto, description: 'Successful Response' })
  async queue() {
    return { data: await this.admin.queueStatus() };
  }

  @Post('batch-retry')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_batch_retry_tasks', summary: 'Batch retry failed/retrying tasks' })
  @ApiOkResponse({ type: AdminTaskBatchResultDto, description: 'Successful Response' })
  async batchRetry(
    @Body(new ZodValidationPipe(AdminBatchTaskIdsSchema)) dto: AdminBatchTaskIdsDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const result = await this.admin.batchRetry(dto.task_ids);
    if (claims) {
      await this.audit.log({
        action: 'task.batch_retry',
        resourceType: 'task',
        actor: claims,
        details: { requested: dto.task_ids.length, succeeded: result.success_count },
      });
    }
    return { data: result };
  }

  @Post('batch-cancel')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_batch_cancel_tasks', summary: 'Batch cancel pending/processing tasks' })
  @ApiOkResponse({ type: AdminTaskBatchResultDto, description: 'Successful Response' })
  async batchCancel(
    @Body(new ZodValidationPipe(AdminBatchTaskIdsSchema)) dto: AdminBatchTaskIdsDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const result = await this.admin.batchCancel(dto.task_ids);
    if (claims) {
      await this.audit.log({
        action: 'task.batch_cancel',
        resourceType: 'task',
        actor: claims,
        details: { requested: dto.task_ids.length, succeeded: result.success_count },
      });
    }
    return { data: result };
  }

  @Post('batch-delete')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_batch_delete_tasks', summary: 'Batch hard-delete tasks' })
  @ApiOkResponse({ type: AdminTaskBatchResultDto, description: 'Successful Response' })
  async batchDelete(
    @Body(new ZodValidationPipe(AdminBatchTaskIdsSchema)) dto: AdminBatchTaskIdsDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const result = await this.admin.batchDelete(dto.task_ids);
    if (claims) {
      await this.audit.log({
        action: 'task.batch_delete',
        resourceType: 'task',
        actor: claims,
        details: { requested: dto.task_ids.length, succeeded: result.success_count },
      });
    }
    return { data: result };
  }

  @Post('cleanup-completed')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_cleanup_completed_tasks', summary: 'Delete completed tasks older than N days' })
  @ApiOkResponse({ type: AdminTaskCleanupResponseDto, description: 'Successful Response' })
  async cleanupCompleted(
    @Body(new ZodValidationPipe(AdminCleanupCompletedSchema)) dto: AdminCleanupCompletedDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const result = await this.admin.cleanupCompleted(dto.older_than_days);
    if (claims) {
      await this.audit.log({
        action: 'task.cleanup_completed',
        resourceType: 'task',
        actor: claims,
        details: { older_than_days: dto.older_than_days, deleted: result.deleted_count },
      });
    }
    return { data: result };
  }

  // ===== parametrised routes =====

  @Get(':id')
  @ApiOperation({ operationId: 'admin_get_task', summary: 'Get task by id (no ownership check)' })
  @ApiOkResponse({ type: AdminTaskListItemDto, description: 'Successful Response' })
  async get(@Param('id') id: string) {
    const task = await this.admin.getById(id);
    return { data: this.toListItem(task) };
  }

  @Post(':id/retry')
  @HttpCode(200)
  @ApiOperation({ operationId: 'admin_retry_task', summary: 'Re-enqueue a failed/retrying task' })
  @ApiOkResponse({ type: AdminTaskRetryResponseDto, description: 'Successful Response' })
  async retry(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const task = await this.admin.retry(id);
    if (claims) {
      await this.audit.log({
        action: 'task.retry',
        resourceType: 'task',
        resourceId: id,
        actor: claims,
        details: { type: task.type, status: task.status },
      });
    }
    return {
      data: {
        id,
        status: task.status,
        message: 'Task queued for retry',
        retry_count: task.retry_count,
      },
    };
  }

  @Delete(':id')
  @ApiOperation({ operationId: 'admin_delete_task', summary: 'Hard-delete a single task' })
  @ApiOkResponse({ type: AdminTaskDeleteResponseDto, description: 'Successful Response' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    // Mirror Python: missing task → 404. service already throws, but the
    // explicit NotFoundException keeps the response shape consistent
    // even if someone refactors the service to return a boolean.
    const task = await this.admin.getById(id).catch(() => {
      throw new NotFoundException({
        code: '4040',
        message: 'Task not found',
      });
    });
    await this.admin.hardDelete(id);
    if (claims) {
      await this.audit.log({
        action: 'task.delete',
        resourceType: 'task',
        resourceId: id,
        actor: claims,
        details: { type: task.type, status: task.status },
      });
    }
    return {
      data: {
        id,
        deleted: true,
        message: 'Task deleted successfully',
      },
    };
  }

  // ===== mapping helper =====

  private toListItem(task: {
    id: string;
    type: string;
    status: string;
    model: string | null;
    provider: string | null;
    params: unknown;
    provider_task_id: string | null;
    result: unknown;
    error: string | null;
    retry_count: number;
    max_retries: number;
    started_at: number | null;
    completed_at: number | null;
    user_id: string | null;
    project_id: string | null;
    created_at: number;
    updated_at: number;
    users?: { id: string; username: string; email: string | null } | null;
    projects?: { id: string; name: string } | null;
  }): AdminTaskListItemDto {
    return {
      id: task.id,
      type: task.type,
      status: task.status,
      model: task.model,
      provider: task.provider,
      params: (task.params ?? null) as never,
      provider_task_id: task.provider_task_id,
      result: (task.result ?? null) as never,
      error: task.error,
      retry_count: task.retry_count,
      max_retries: task.max_retries,
      started_at: task.started_at != null ? new Date(task.started_at * 1000).toISOString() : null,
      completed_at: task.completed_at != null ? new Date(task.completed_at * 1000).toISOString() : null,
      user_id: task.user_id,
      project_id: task.project_id,
      user_name: task.users?.username ?? null,
      user_email: task.users?.email ?? null,
      project_name: task.projects?.name ?? null,
      created_at: new Date(task.created_at * 1000).toISOString(),
      updated_at: new Date(task.updated_at * 1000).toISOString(),
    };
  }
}
