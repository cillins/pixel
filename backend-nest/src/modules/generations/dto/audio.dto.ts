import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Audio generation — mirrors `AudioGenerationRequest` in
 * `backend/src/models/schemas/generation.py:370`.
 */
export const AudioGenerationSchema = z.object({
  text: z.string().min(1).max(8000),
  model: z
    .string()
    .min(3)
    .max(200)
    .regex(/^[\w-]+\/[\w.-]+$/, {
      message: "model must be in the form 'provider/model_key'",
    }),
  voice: z.string().min(1).max(50).optional().nullable(),
  projectId: z.string().min(1).max(64).optional().nullable(),
  storyboardId: z.string().min(1).max(64).optional().nullable(),
  source: z.string().min(1).max(50).optional().nullable(),
  sourceId: z.string().min(1).max(64).optional().nullable(),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
});
export class AudioGenerationDto extends createZodDto(AudioGenerationSchema) {}

/**
 * Legacy `POST /audio/generate` — `GenerateAudioRequest` in
 * `backend/src/models/schemas/generation.py:545`. The model is
 * optional here; we fall back to the system default audio model.
 */
export const LegacyAudioGenerationSchema = z.object({
  text: z.string().min(1).max(8000),
  voice: z.string().min(1).max(50).optional().nullable(),
  model: z
    .string()
    .regex(/^[\w-]+\/[\w.-]+$/)
    .optional()
    .nullable(),
  provider: z.string().min(1).max(50).optional().nullable(),
  projectId: z.string().min(1).max(64).optional().nullable(),
  storyboardId: z.string().min(1).max(64).optional().nullable(),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
});
export class LegacyAudioGenerationDto extends createZodDto(LegacyAudioGenerationSchema) {}

/**
 * Project export — `ExportProjectRequest` in
 * `backend/src/models/schemas/generation.py:561`. Synchronous
 * endpoint that just enumerates a project's media. The actual
 * transcode/pack is out of scope for v1 — we return the asset
 * URLs so the browser can stitch them itself (or a future
 * worker can run ffmpeg against the same list).
 */
export const ExportProjectSchema = z.object({
  format: z.enum(['mp4', 'webm', 'zip']).default('mp4'),
});
export class ExportProjectDto extends createZodDto(ExportProjectSchema) {}

export class ExportProjectResponseDto {
  @ApiProperty() projectId!: string;
  @ApiProperty() format!: string;
  @ApiProperty({ type: [String] }) mediaUrls!: string[];
  @ApiProperty({ description: 'Stub — real pack URL requires a worker job.' }) downloadUrl!: string | null;
  @ApiProperty() status!: string;
}
