/**
 * DTOs for project initialization endpoints.
 *
 * Port of Python `InitializeProjectRequest` from `backend/src/models/schemas/project.py`.
 */
import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

export const InitializeProjectSchema = z.object({
  name: z.string().min(1).max(200),
  novel_text: z.string().min(1),
  style: z.string().optional().nullable(),
  model: z.string().optional().nullable(),
  provider: z.string().optional().nullable(),
});

export class InitializeProjectDto extends createZodDto(InitializeProjectSchema) {}
