import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Image generation — mirrors `ImageGenerationRequest` in
 * `backend/src/models/schemas/generation.py:147`. Frontend sends
 * camelCase; we keep that here so OpenAPI matches what the UI sends.
 */
export const ImageGenerationSchema = z.object({
  prompt: z.string().min(1).max(8000),
  negativePrompt: z.string().max(8000).optional().nullable(),
  model: z
    .string()
    .min(3)
    .max(200)
    .regex(/^[\w-]+\/[\w.-]+$/, {
      message: "model must be in the form 'provider/model_key'",
    }),
  imageInputs: z.array(z.string().url().or(z.string().startsWith('/'))).max(10).optional(),
  resolution: z
    .string()
    .regex(/^(1K|2K|4K|720P|1080P|480P|360P)$/i)
    .optional()
    .nullable(),
  aspectRatio: z
    .string()
    .regex(/^\d+:\d+$/)
    .optional()
    .nullable(),
  n: z.coerce.number().int().min(1).max(10).default(1),
  projectId: z.string().min(1).max(64).optional().nullable(),
  source: z.string().min(1).max(50).optional().nullable(),
  sourceId: z.string().min(1).max(64).optional().nullable(),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
});
export class ImageGenerationDto extends createZodDto(ImageGenerationSchema) {}

export const UpscaleImageSchema = z.object({
  imageUrl: z.string().min(1).max(2000),
  rate: z.coerce.number().int().min(2).max(8).default(2),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
});
export class UpscaleImageDto extends createZodDto(UpscaleImageSchema) {}

export class UpscaleImageResponseDto {
  @ApiProperty() originalUrl!: string;
  @ApiProperty() upscaledUrl!: string;
}
