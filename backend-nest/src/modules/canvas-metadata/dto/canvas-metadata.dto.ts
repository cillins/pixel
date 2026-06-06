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
  // order_index is server-assigned for general canvases; clients may pass it
  // explicitly only when re-creating a specific type.
  order_index: z.number().int().min(0).optional(),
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

// Python's `reorder_canvases` accepts a top-level list of `{id, order_index}`
// dicts (see `canvas_metadata.py:340`). We mirror that wire shape so legacy
// Python SDKs and curl recipes work without change. Snake-case field names
// match the Python service (`item["order_index"]` at `services/...:362`).
export const ReorderCanvasItemSchema = z.object({
  id: z.string().min(1),
  order_index: z.number().int().min(0),
});
export const ReorderCanvasSchema = z.array(ReorderCanvasItemSchema);

export class CreateCanvasMetadataDto extends createZodDto(
  CreateCanvasMetadataSchema,
) {}
export class UpdateCanvasMetadataDto extends createZodDto(
  UpdateCanvasMetadataSchema,
) {}
export class ReorderCanvasDto extends createZodDto(ReorderCanvasSchema) {}
export class ReorderCanvasItemDto extends createZodDto(
  ReorderCanvasItemSchema,
) {}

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
