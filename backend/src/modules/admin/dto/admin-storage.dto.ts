import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

// ===== query schemas =====

export const AdminListStorageFilesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  user_id: z.string().min(1).max(64).optional(),
  project_id: z.string().min(1).max(64).optional(),
  search: z.string().min(1).max(200).optional(),
});

export const AdminUserRankingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminCleanupQuerySchema = z.object({
  dry_run: z
    .union([z.literal('true'), z.literal('false')])
    .optional()
    .transform((v) => v !== 'false'),
});

// ===== DTOs =====

export class AdminListStorageFilesQueryDto extends createZodDto(
  AdminListStorageFilesQuerySchema,
) {}
export class AdminUserRankingQueryDto extends createZodDto(AdminUserRankingQuerySchema) {}
export class AdminCleanupQueryDto extends createZodDto(AdminCleanupQuerySchema) {}

// ===== response shapes =====

export class AdminStorageStatsDto {
  @ApiProperty() total_capacity!: number;
  @ApiProperty() used_space!: number;
  @ApiProperty() file_count!: number;
  @ApiProperty() usage_percent!: number;
}

export class AdminStorageFileItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() path!: string;
  @ApiProperty() size!: number;
  @ApiProperty() user_id!: string;
  @ApiProperty({ nullable: true }) username!: string | null;
  @ApiProperty() project_id!: string;
  @ApiProperty({ nullable: true }) project_name!: string | null;
  @ApiProperty() created_at!: number;
}

export class AdminStorageUserRankingItemDto {
  @ApiProperty() user_id!: string;
  @ApiProperty() username!: string;
  @ApiProperty() storage_used!: number;
  @ApiProperty() file_count!: number;
  @ApiProperty() rank!: number;
}

export class AdminStorageConfigDto {
  @ApiProperty() storage_type!: string;
  @ApiProperty({ nullable: true }) base_path!: string | null;
  @ApiProperty() max_file_size!: number;
  @ApiProperty({ type: [String] }) allowed_extensions!: string[];
}

export class AdminStorageCleanupResponseDto {
  @ApiProperty() orphan_count!: number;
  @ApiProperty() deleted_count!: number;
  @ApiProperty() deleted_size!: number;
  @ApiProperty() dry_run!: boolean;
  @ApiProperty() message!: string;
}
