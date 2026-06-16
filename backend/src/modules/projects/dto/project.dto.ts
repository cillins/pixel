import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// === Zod source-of-truth schemas ===
// Pydantic equivalents in backend/src/models/schemas/project.py

export const StyleParamsSchema = z
  .object({
    style: z.string().optional(),
    preset: z.string().optional(),
    color_palette: z.array(z.string()).optional(),
    negative_prompt: z.string().optional(),
  })
  .passthrough();

export const ProjectStatusSchema = z.enum([
  'draft',
  'initializing',
  'ready',
  'processing',
  'completed',
  'failed',
  'archived',
]);

export const CreateProjectSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  type: z.string().default('canvas'),
  chapters: z.array(z.record(z.unknown())).optional().nullable(),
  style_params: StyleParamsSchema.optional().nullable(),
});

export const UpdateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  resolution: z.string().optional().nullable(),
  ratio: z.string().optional().nullable(),
  style_id: z.string().optional().nullable(),
  style_params: StyleParamsSchema.optional().nullable(),
  chapters: z.array(z.record(z.unknown())).optional().nullable(),
});

export const ListProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
  status: ProjectStatusSchema.optional(),
});

// === Generated DTO classes (for Swagger + body validation) ===

export class CreateProjectDto extends createZodDto(CreateProjectSchema) {}
export class UpdateProjectDto extends createZodDto(UpdateProjectSchema) {}
export class ListProjectsQueryDto extends createZodDto(ListProjectsQuerySchema) {}

// === Response DTO ===

export class ProjectResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true }) resolution!: string | null;
  @ApiProperty({ nullable: true }) ratio!: string | null;
  @ApiProperty({ nullable: true }) style_id!: string | null;
  @ApiPropertyOptional({ nullable: true }) styleId?: string | null;
  @ApiProperty({ type: 'object', nullable: true, additionalProperties: true })
  style_params!: Record<string, unknown> | null;
  @ApiPropertyOptional({ type: 'object', nullable: true, additionalProperties: true })
  styleParams?: Record<string, unknown> | null;
  @ApiProperty({ type: 'array', nullable: true, items: { type: 'object', additionalProperties: true } })
  chapters!: Array<Record<string, unknown>> | null;
  @ApiPropertyOptional({ type: 'object', nullable: true, additionalProperties: true })
  progress?: Record<string, unknown> | null;
  @ApiPropertyOptional({ type: 'object', nullable: true, additionalProperties: true })
  error?: Record<string, unknown> | null;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty() created_at!: number;
  @ApiProperty() updated_at!: number;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  assets?: Array<Record<string, unknown>>;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  episodes?: Array<Record<string, unknown>>;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  storyboards?: Array<Record<string, unknown>>;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  generalCanvases?: Array<Record<string, unknown>>;
  @ApiPropertyOptional({ type: 'array', items: { type: 'object', additionalProperties: true } })
  canvasMetadata?: Array<Record<string, unknown>>;
}
