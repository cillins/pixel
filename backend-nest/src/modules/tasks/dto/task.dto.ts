import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { TASK_TYPES } from '../task-config';

// --- query schemas ---

export const ListTasksQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  type: z.string().min(1).max(50).optional(),
  status: z.string().min(1).max(50).optional(),
  project_id: z.string().min(1).max(64).optional(),
  user_id: z.string().min(1).max(64).optional(),
});

// --- mutation schemas ---

export const CreateTaskSchema = z.object({
  type: z.enum(TASK_TYPES as [string, ...string[]]),
  model: z
    .string()
    .min(3)
    .max(200)
    .regex(/^[\w-]+\/[\w.-]+$/, {
      message: 'model must be in the form provider/model_key',
    }),
  params: z.record(z.string(), z.unknown()).default({}),
  project_id: z.string().min(1).max(64).optional().nullable(),
  priority: z.coerce.number().int().min(1).max(10).optional().default(5),
});

// --- DTOs ---

export class ListTasksQueryDto extends createZodDto(ListTasksQuerySchema) {}
export class CreateTaskDto extends createZodDto(CreateTaskSchema) {}

// --- response shapes ---

export class TaskResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty() model!: string | null;
  @ApiProperty() provider!: string | null;
  @ApiProperty({ type: Object, nullable: true }) params!: Prisma.JsonValue | null;
  @ApiProperty() provider_task_id!: string | null;
  @ApiProperty({ type: Object, nullable: true }) result!: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true }) error!: string | null;
  @ApiProperty() retry_count!: number;
  @ApiProperty() max_retries!: number;
  @ApiProperty({ nullable: true }) started_at!: number | null;
  @ApiProperty({ nullable: true }) completed_at!: number | null;
  @ApiProperty() user_id!: string | null;
  @ApiProperty() project_id!: string | null;
  @ApiProperty() created_at!: number;
  @ApiProperty() updated_at!: number;
}
