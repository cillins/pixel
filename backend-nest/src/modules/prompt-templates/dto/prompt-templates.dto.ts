import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

// ===== query schemas =====

export const ListPromptTemplatesQuerySchema = z.object({
  category: z.string().min(1).max(50).optional(),
  target_type: z.enum(['image', 'video', 'audio', 'music', 'both']).optional(),
  search: z.string().min(1).max(200).optional(),
  favorites_only: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((v) => v === 'true'),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

// ===== body schemas =====

export const CreatePromptTemplateSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(1000).optional().nullable(),
  content: z.string().min(1).max(8000),
  category: z.string().min(1).max(50),
  tags: z.string().max(500).optional().nullable(),
  target_type: z.enum(['image', 'video', 'audio', 'music', 'both']),
  is_public: z.boolean().default(false),
});

export const UpdatePromptTemplateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional().nullable(),
  content: z.string().min(1).max(8000).optional(),
  category: z.string().min(1).max(50).optional(),
  tags: z.string().max(500).optional().nullable(),
  target_type: z.enum(['image', 'video', 'audio', 'music', 'both']).optional(),
  is_public: z.boolean().optional(),
});

export const ApplyTemplateSchema = z.object({
  user_prompt: z.string().min(1).max(8000),
});

// ===== DTOs =====

export class ListPromptTemplatesQueryDto extends createZodDto(
  ListPromptTemplatesQuerySchema,
) {}
export class CreatePromptTemplateDto extends createZodDto(CreatePromptTemplateSchema) {}
export class UpdatePromptTemplateDto extends createZodDto(UpdatePromptTemplateSchema) {}
export class ApplyTemplateDto extends createZodDto(ApplyTemplateSchema) {}

// ===== response shapes =====

export class PromptTemplateDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty() content!: string;
  @ApiProperty() category!: string;
  @ApiProperty({ nullable: true }) tags!: string | null;
  @ApiProperty() target_type!: string;
  @ApiProperty() is_public!: boolean;
  @ApiProperty() usage_count!: number;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty() created_at!: number;
  @ApiProperty() updated_at!: number;
  @ApiProperty() is_favorite!: boolean;
}

export class PromptTemplateListDto {
  @ApiProperty({ type: [PromptTemplateDto] }) items!: PromptTemplateDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() page_size!: number;
}

export class PromptCategoryDto {
  @ApiProperty() value!: string;
  @ApiProperty() label!: string;
  @ApiProperty() count!: number;
}

export class ApplyTemplateResultDto {
  @ApiProperty() original!: string;
  @ApiProperty() enhanced!: string;
}
