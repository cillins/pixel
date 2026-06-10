import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';

// ============================================================================
// Query schemas
// ============================================================================

/**
 * Mirrors `backend/src/api/admin/tasks.py:24` `list_tasks`. The Python
 * implementation accepts a free-form `filter` JSON string AND a flat
 * `task_type` / `status` / `user_id` / `project_id` query. We keep the
 * flat shape for the OpenAPI surface — the Python JSON filter is a
 * 1:1 feature gap, out of scope for v1 of the Nest port.
 */
export const AdminListTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  task_type: z.string().min(1).max(50).optional(),
  status: z.string().min(1).max(50).optional(),
  user_id: z.string().min(1).max(64).optional(),
  project_id: z.string().min(1).max(64).optional(),
});

export const AdminCleanupCompletedSchema = z.object({
  older_than_days: z.coerce.number().int().min(1).max(365).default(30),
});

// ============================================================================
// Body schemas
// ============================================================================

export const AdminBatchTaskIdsSchema = z.object({
  task_ids: z.array(z.string().min(1).max(128)).min(1).max(500),
});

// ============================================================================
// DTOs
// ============================================================================

export class AdminListTasksQueryDto extends createZodDto(AdminListTasksQuerySchema) {}
export class AdminCleanupCompletedDto extends createZodDto(AdminCleanupCompletedSchema) {}
export class AdminBatchTaskIdsDto extends createZodDto(AdminBatchTaskIdsSchema) {}

// ============================================================================
// Response shapes
// ============================================================================

export class AdminTaskListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true }) model!: string | null;
  @ApiProperty({ nullable: true }) provider!: string | null;
  @ApiProperty({ type: Object, nullable: true }) params!: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true }) provider_task_id!: string | null;
  @ApiProperty({ type: Object, nullable: true }) result!: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true }) error!: string | null;
  @ApiProperty() retry_count!: number;
  @ApiProperty() max_retries!: number;
  @ApiProperty({ nullable: true }) started_at!: string | null;
  @ApiProperty({ nullable: true }) completed_at!: string | null;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty({ nullable: true }) project_id!: string | null;
  @ApiProperty({ nullable: true }) user_name!: string | null;
  @ApiProperty({ nullable: true }) user_email!: string | null;
  @ApiProperty({ nullable: true }) project_name!: string | null;
  @ApiProperty() created_at!: string;
  @ApiProperty() updated_at!: string;
}

export class AdminTaskStatsDto {
  @ApiProperty() total!: number;
  @ApiProperty() by_status!: Record<string, number>;
  @ApiProperty() by_type!: Record<string, number>;
  @ApiProperty() last_24h!: number;
}

export class AdminTaskQueueStatusDto {
  @ApiProperty() waiting!: number;
  @ApiProperty() active!: number;
  @ApiProperty() completed!: number;
  @ApiProperty() failed!: number;
  @ApiProperty() delayed!: number;
  @ApiProperty() redis_connected!: boolean;
}

export class AdminTaskRetryResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() status!: string;
  @ApiProperty() message!: string;
  @ApiProperty() retry_count!: number;
}

export class AdminTaskDeleteResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() deleted!: boolean;
  @ApiProperty() message!: string;
}

export class AdminTaskBatchResultDto {
  @ApiProperty({ type: [String] }) retried!: string[];
  @ApiProperty({ type: [String] }) cancelled!: string[];
  @ApiProperty({ type: [String] }) deleted!: string[];
  @ApiProperty({ type: [Object] })
  failed!: { id: string; reason: string }[];
  @ApiProperty() total!: number;
  @ApiProperty() success_count!: number;
  @ApiProperty() message!: string;
}

export class AdminTaskCleanupResponseDto {
  @ApiProperty() deleted_count!: number;
  @ApiProperty() older_than_days!: number;
  @ApiProperty() cutoff_date!: string;
  @ApiProperty() message!: string;
}
