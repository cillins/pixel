import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodValidationPipe } from 'nestjs-zod';
import { ResponseModel } from '../../common/dto/response.dto';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtClaims } from '../auth/auth.service';
import { TasksService } from './tasks.service';
import { TasksRepository } from './tasks.repository';
import {
  CreateTaskDto,
  CreateTaskSchema,
  ListTasksQueryDto,
  ListTasksQuerySchema,
  TaskResponseDto,
} from './dto/task.dto';

@ApiTags('tasks')
@Controller('v1/tasks')
export class TasksController {
  constructor(
    private readonly tasks: TasksService,
    private readonly repo: TasksRepository,
  ) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ operationId: 'create_task', summary: 'Enqueue a generation task' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async create(
    @Body(new ZodValidationPipe(CreateTaskSchema)) dto: CreateTaskDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const task = await this.tasks.create(dto, claims?.sub ?? null);
    return { data: this.toDto(task) };
  }

  @Get()
  @ApiOperation({ operationId: 'list_tasks', summary: 'List tasks (paginated)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async list(
    @Query(new ZodValidationPipe(ListTasksQuerySchema)) query: ListTasksQueryDto,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const { items, total, page, page_size } = await this.tasks.list(
      query,
      claims?.sub ?? null,
    );
    return {
      data: items.map((t) => this.toDto(t)),
      meta: {
        page,
        page_size,
        total,
        total_pages: Math.ceil(total / page_size),
      },
    };
  }

  /**
   * GET /tasks/stats — declared BEFORE the `:id` parametrised route
   * so Nest doesn't try to match `stats` as a task id. Same caveat
   * as Python's `backend/src/api/tasks.py:22`.
   */
  @Get('stats')
  @ApiOperation({ operationId: 'get_task_stats', summary: 'Aggregate task counts for the caller' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async stats(@CurrentUser() claims: JwtClaims | null) {
    return { data: await this.tasks.stats(claims?.sub ?? null) };
  }

  @Get(':id')
  @ApiOperation({ operationId: 'get_task', summary: 'Get task by id' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async get(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const task = await this.tasks.getById(id, claims?.sub ?? null);
    return { data: this.toDto(task) };
  }

  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ operationId: 'cancel_task', summary: 'Cancel a pending or processing task' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async cancel(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const task = await this.tasks.cancel(id, claims?.sub ?? null);
    return { data: this.toDto(task) };
  }

  /**
   * DELETE alias for cancel — Python's `backend/src/api/tasks.py:105`
   * exposes cancel as `DELETE /tasks/{id}`. We keep `POST :id/cancel`
   * for symmetry with the rest of the API (most state-mutating actions
   * are POSTs in our schema) but the DELETE form is what the legacy
   * frontend SDK and a handful of curl recipes expect.
   */
  @Delete(':id')
  @HttpCode(200)
  @ApiOperation({ operationId: 'delete_task', summary: 'Delete / cancel a task (alias for POST :id/cancel)' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() claims: JwtClaims | null,
  ) {
    const task = await this.tasks.cancel(id, claims?.sub ?? null);
    return {
      data: {
        task_id: task.id,
        cancelled: true,
      },
    };
  }

  /**
   * GET /tasks/stats — declared BEFORE the `:id` parametrised route
   * so Nest doesn't try to match `stats` as a task id. Same caveat
   * as Python's `backend/src/api/tasks.py:22`.
   */
  @Get('stats')
  @ApiOperation({ operationId: 'get_task_stats', summary: 'Aggregate task counts for the caller' })
  @ApiOkResponse({ type: ResponseModel, description: 'Successful Response' })
  async stats(@CurrentUser() claims: JwtClaims | null) {
    return { data: await this.tasks.stats(claims?.sub ?? null) };
  }

  // === mapping helpers ===

  private toDto(task: NonNullable<Awaited<ReturnType<TasksRepository['findById']>>>): TaskResponseDto {
    return {
      id: task.id,
      type: task.type,
      status: task.status,
      model: task.model,
      provider: task.provider,
      params: task.params,
      provider_task_id: task.provider_task_id,
      result: task.result,
      error: task.error,
      retry_count: task.retry_count,
      max_retries: task.max_retries,
      started_at: task.started_at,
      completed_at: task.completed_at,
      user_id: task.user_id,
      project_id: task.project_id,
      created_at: task.created_at,
      updated_at: task.updated_at,
    };
  }
}
