import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Provider names we accept. The Python backend has a similar set; we keep
 * the union permissive on the wire (`ProviderId` is enforced at submit time
 * by the provider registry) but still constrain to known strings so a typo
 * from the client gets a 400 instead of a 500.
 *
 * Keep this in sync with `src/modules/providers/types.ts:ProviderId`.
 */
const KNOWN_PROVIDERS = [
  'dashscope',
  'kling',
  'volcengine',
  'modelscope',
  'minimax',
  'midjourney',
  'openai',
  'google',
  'anthropic',
  'moonshot',
  'alibaba',
] as const;

// ============================================================================
// Mutation schemas
// ============================================================================

export const CreateApiKeySchema = z.object({
  provider: z.enum(KNOWN_PROVIDERS, {
    errorMap: () => ({ message: 'Unknown provider' }),
  }),
  apiKey: z.string().min(1).max(2048),
  name: z.string().min(1).max(120).optional(),
  extraConfig: z.record(z.unknown()).optional(),
});

export const UpdateApiKeySchema = z
  .object({
    name: z.string().min(1).max(120).optional(),
    apiKey: z.string().min(1).max(2048).optional(),
    isActive: z.boolean().optional(),
    extraConfig: z.record(z.unknown()).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: 'At least one field is required',
  });

// ============================================================================
// Query schemas
// ============================================================================

export const ListApiKeysQuerySchema = z.object({
  includeInactive: z.coerce.boolean().optional().default(false),
});

export const AdminListApiKeysQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  userId: z.string().min(1).optional(),
  provider: z.enum(KNOWN_PROVIDERS).optional(),
});

// ============================================================================
// DTOs (Zod → class shape for Swagger / NestJS validation pipe)
// ============================================================================

export class CreateApiKeyDto extends createZodDto(CreateApiKeySchema) {}
export class UpdateApiKeyDto extends createZodDto(UpdateApiKeySchema) {}
export class ListApiKeysQueryDto extends createZodDto(ListApiKeysQuerySchema) {}
export class AdminListApiKeysQueryDto extends createZodDto(
  AdminListApiKeysQuerySchema,
) {}

// ============================================================================
// Response shapes
// ============================================================================

/**
 * Public view of a stored API key. Never carries the raw key — only
 * `maskedKey` (first 8 chars + `***`). The service layer is the single
 * place that constructs this from a row + a decrypted plaintext.
 */
export class ApiKeyResponse {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() name!: string | null;
  @ApiProperty() maskedKey!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: number;
  @ApiProperty() updatedAt!: number;
  @ApiProperty({ required: false, nullable: true })
  lastUsedAt!: number | null;
  @ApiProperty() usageCount!: number;
  @ApiProperty({ required: false, nullable: true, type: Object })
  extraConfig!: Record<string, unknown> | null;
}

export class ApiKeyVerifyResponse {
  @ApiProperty() valid!: boolean;
  @ApiProperty({ required: false, nullable: true })
  provider!: string | null;
  @ApiProperty({ required: false, nullable: true })
  message!: string | null;
  @ApiProperty({ required: false, nullable: true })
  error!: string | null;
}

export class AdminApiKeyListItem {
  @ApiProperty() id!: string;
  @ApiProperty() userId!: string;
  @ApiProperty() username!: string;
  @ApiProperty() email!: string;
  @ApiProperty() provider!: string;
  @ApiProperty() name!: string;
  @ApiProperty() maskedKey!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() createdAt!: number;
  @ApiProperty({ required: false, nullable: true })
  lastUsedAt!: number | null;
  @ApiProperty() usageCount!: number;
}

export class AdminApiKeyUsageRecord {
  @ApiProperty({ required: false, nullable: true }) taskId!: string | null;
  @ApiProperty({ required: false, nullable: true }) taskType!: string | null;
  @ApiProperty({ required: false, nullable: true }) model!: string | null;
  @ApiProperty() provider!: string;
  @ApiProperty({ required: false, nullable: true })
  creditsUsed!: number | null;
  @ApiProperty() createdAt!: string;
}

export class AdminApiKeyUsageResponse {
  @ApiProperty() keyId!: string;
  @ApiProperty() usageCount!: number;
  @ApiProperty({ type: AdminApiKeyUsageRecord, isArray: true })
  records!: AdminApiKeyUsageRecord[];
}
