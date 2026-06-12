import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

/**
 * Video generation — mirrors `VideoGenerationRequest` in
 * `backend/src/models/schemas/generation.py:258`.
 */
export const VideoGenerationSchema = z
  .object({
    prompt: z.string().max(8000).optional().nullable(),
    negativePrompt: z.string().max(8000).optional().nullable(),
    model: z
      .string()
      .min(3)
      .max(200)
      .regex(/^[\w-]+\/[\w.-]+$/, {
        message: "model must be in the form 'provider/model_key'",
      }),
    imageInputs: z.array(z.string()).max(10).optional(),
    videoInputs: z.array(z.string()).max(10).optional(),
    audioInputs: z.array(z.string()).max(10).optional(),
    enableAudio: z.coerce.boolean().default(true),
    duration: z.coerce.number().int().min(1).max(60).default(5),
    aspectRatio: z
      .string()
      .regex(/^\d+:\d+$/)
      .optional()
      .nullable(),
    resolution: z
      .string()
      .regex(/^(1K|2K|4K|720P|1080P|480P|360P)$/i)
      .optional()
      .nullable(),
    n: z.coerce.number().int().min(1).max(10).default(1),
    cameraControl: z.string().max(50).optional().nullable(),
    shotType: z.string().max(50).optional().nullable(),
    projectId: z.string().min(1).max(64).optional().nullable(),
    source: z.string().min(1).max(50).optional().nullable(),
    sourceId: z.string().min(1).max(64).optional().nullable(),
    extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
  })
  // At least one of prompt / imageInputs / videoInputs must be present
  // (Python: VideoGenerationRequest.validate_input_required).
  .refine(
    (d) => Boolean(d.prompt) || (d.imageInputs?.length ?? 0) > 0 || (d.videoInputs?.length ?? 0) > 0,
    { message: 'Either prompt, imageInputs, or videoInputs must be provided' },
  );
export class VideoGenerationDto extends createZodDto(VideoGenerationSchema) {}
