import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';

// ============================================================================
// Body schemas
// ============================================================================

/**
 * Mirrors `backend/src/api/admin/settings.py:23` and
 * `backend/src/models/admin_schemas.py:397` `SystemSettingUpdateRequest`.
 * `value` is intentionally `z.unknown()` — admin can set booleans, numbers,
 * strings, objects, arrays. The `description` is optional and only set
 * when the key is being created for the first time.
 */
export const AdminUpdateSettingSchema = z.object({
  value: z.unknown(),
  description: z.string().min(1).max(500).optional(),
});

// ============================================================================
// DTOs
// ============================================================================

export class AdminUpdateSettingDto extends createZodDto(AdminUpdateSettingSchema) {}

// ============================================================================
// Response shapes
// ============================================================================

export class AdminSystemSettingItemDto {
  @ApiProperty() key!: string;
  @ApiProperty({ type: Object, nullable: true }) value!: Prisma.JsonValue | null;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ nullable: true }) updated_by!: string | null;
  @ApiProperty({ nullable: true }) updated_at!: number | null;
}

export class AdminSystemSettingsResponseDto {
  @ApiProperty({ type: [AdminSystemSettingItemDto] }) settings!: AdminSystemSettingItemDto[];
}

export class AdminSystemSettingUpdateResponseDto {
  @ApiProperty() key!: string;
  @ApiProperty({ type: Object, nullable: true }) value!: Prisma.JsonValue | null;
  @ApiProperty() updated_at!: number;
  @ApiProperty() message!: string;
}
