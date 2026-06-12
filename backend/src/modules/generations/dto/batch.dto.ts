import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Batch generation — `BatchGenerationRequest` in
 * `backend/src/api/generations/batch.py:30`. Up to 20 items per
 * call. Each item is a free-form object that looks like one of
 * the per-type DTOs (`type` + `model` + `prompt` + ...). We don't
 * fully validate the per-type shape here — the per-item loop
 * dispatches based on `item.type`.
 */
export const BatchItemSchema = z.object({
  type: z.enum(['image', 'video', 'audio', 'music', 'lyrics', 'upscale']),
  model: z.string().min(3).max(200).optional(),
  prompt: z.string().max(8000).optional(),
  text: z.string().max(8000).optional(),
  imageUrl: z.string().optional(),
  // Anything else flows into `params` verbatim.
}).passthrough();

export const BatchGenerationSchema = z.object({
  items: z.array(BatchItemSchema).min(1).max(20),
});
export class BatchGenerationDto extends createZodDto(BatchGenerationSchema) {}

export class BatchGenerationResponseDto {
  @ApiProperty({ type: [String] }) taskIds!: string[];
  @ApiProperty() total!: number;
  @ApiProperty() created!: number;
  @ApiProperty() failed!: number;
  @ApiProperty({ type: [Object] }) errors!: Array<{ index: number; error: string }>;
}
