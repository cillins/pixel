import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

export const CanvasTypeSchema = z.enum(['general', 'asset', 'storyboard']);

export const CreateCanvasMetadataSchema = z.object({
  canvas_type: CanvasTypeSchema.default('general'),
  related_entity_type: z.string().optional().nullable(),
  related_entity_id: z.string().optional().nullable(),
  name: z.string().min(1).max(200),
  description: z.string().optional().nullable(),
  order_index: z.number().int().min(0).default(0),
  is_pinned: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  node_count: z.number().int().min(0).default(0),
});

export const UpdateCanvasMetadataSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().optional().nullable(),
  order_index: z.number().int().min(0).optional(),
  is_pinned: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  node_count: z.number().int().min(0).optional(),
});

export const ReorderCanvasSchema = z.object({
  ordered_ids: z.array(z.string().min(1)),
});

export class CreateCanvasMetadataDto extends createZodDto(
  CreateCanvasMetadataSchema,
) {}
export class UpdateCanvasMetadataDto extends createZodDto(
  UpdateCanvasMetadataSchema,
) {}
export class ReorderCanvasDto extends createZodDto(ReorderCanvasSchema) {}

export class CanvasMetadataResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() projectId!: string;
  @ApiProperty() canvasType!: string;
  @ApiProperty({ nullable: true }) relatedEntityType!: string | null;
  @ApiProperty({ nullable: true }) relatedEntityId!: string | null;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty() orderIndex!: number;
  @ApiProperty() isPinned!: boolean;
  @ApiProperty({ type: [String] }) tags!: string[];
  @ApiProperty() nodeCount!: number;
  @ApiProperty({ nullable: true }) lastAccessedAt!: number | null;
  @ApiProperty() accessCount!: number;
  @ApiProperty() createdAt!: number;
  @ApiProperty() updatedAt!: number;
  @ApiProperty({ nullable: true }) deletedAt!: number | null;
}
