import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

// --- query schemas ---

export const ModelsSearchQuerySchema = z.object({
  q: z.string().min(1).max(200).optional(),
  type: z.string().min(1).max(50).optional(),
  provider: z.string().min(1).max(50).optional(),
  enabled: z.coerce.boolean().optional(),
});
export class ModelsSearchQueryDto extends createZodDto(ModelsSearchQuerySchema) {}

// --- mutation schemas ---

export const RegisterModelSchema = z.object({
  model_id: z.string().min(3).max(200),
  provider: z.string().min(1).max(50),
  name: z.string().min(1).max(200),
  type: z.enum(['image', 'video', 'audio', 'lyrics', 'music', 'llm', 'upscale']),
  enabled: z.boolean().default(true),
  config: z.record(z.string(), z.unknown()).default({}),
});
export class RegisterModelDto extends createZodDto(RegisterModelSchema) {}

/**
 * System config — camelCase in, camelCase out. The disk format
 * (`user_config.json`) and the frontend's `SystemConfig = Record<string, any>`
 * both use camelCase (`defaultImageModel`, `defaultLLMModel`, ...).
 *
 * For Python parity, the controller layer translates snake_case input
 * keys to camelCase *before* this DTO sees them — see
 * `ConfigController.updateSystem`. Doing it in Zod's `preprocess` was
 * tried and dropped because it's a lossy round-trip for fields like
 * `defaultLLMModel` (snake form `default_llm_model` is ambiguous
 * between `defaultLLMModel` and `defaultLlmModel`).
 */
export const SystemConfigSchema = z.object({
  defaultImageModel: z.string().min(1).max(200).optional().nullable(),
  defaultVideoModel: z.string().min(1).max(200).optional().nullable(),
  defaultAudioModel: z.string().min(1).max(200).optional().nullable(),
  defaultLLMModel: z.string().min(1).max(200).optional().nullable(),
  defaultStyle: z.string().min(1).max(100).optional().nullable(),
  defaultResolution: z.string().min(1).max(50).optional().nullable(),
  defaultRatio: z.string().min(1).max(50).optional().nullable(),
  defaultAspectRatio: z.string().min(1).max(50).optional().nullable(),
});
export class SystemConfigDto extends createZodDto(SystemConfigSchema) {}

export const CreateStyleSchema = z.object({
  id: z.string().min(1).max(64).regex(/^[a-z0-9-]+$/, {
    message: 'style id must be kebab-case lowercase',
  }),
  name: z.string().min(1).max(100),
  type: z.string().min(1).max(50).default('prompt'),
  desc: z.string().min(1).max(500),
  prompt: z.string().min(1).max(2000),
  color: z.string().min(1).max(100).optional().nullable(),
});
export class CreateStyleDto extends createZodDto(CreateStyleSchema) {}
export const UpdateStyleSchema = CreateStyleSchema.partial();
export class UpdateStyleDto extends createZodDto(UpdateStyleSchema) {}

export const SignUrlSchema = z.object({
  url: z.string().url().max(2000),
});
export class SignUrlDto extends createZodDto(SignUrlSchema) {}

// --- response shapes ---

export class ProviderKeyFieldDto {
  @ApiProperty() name!: string;
  @ApiProperty() label!: string;
  @ApiProperty() placeholder!: string;
  @ApiProperty() required!: boolean;
  @ApiProperty({ required: false, default: 'text' }) type?: string;
}

export class ProviderConfigDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() description!: string;
  @ApiProperty({ type: [ProviderKeyFieldDto] }) fields!: ProviderKeyFieldDto[];
  @ApiProperty({ required: false, nullable: true }) helpUrl?: string | null;
}

export class StyleDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiProperty() desc!: string;
  @ApiProperty() prompt!: string;
  @ApiProperty({ required: false, nullable: true }) color?: string | null;
}
