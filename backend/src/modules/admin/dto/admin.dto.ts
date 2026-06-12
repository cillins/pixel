import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

// --- query schemas ---

export const ListUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  is_active: z.coerce.boolean().optional(),
  is_superuser: z.coerce.boolean().optional(),
  search: z.string().min(1).max(100).optional(),
});

export const ListProjectsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().min(1).max(50).optional(),
  type: z.string().min(1).max(50).optional(),
  search: z.string().min(1).max(100).optional(),
});

export const ActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

// --- mutation schemas ---

const RoleArray = z.array(z.string().min(1).max(64)).max(50).default([]);

export const CreateUserSchema = z.object({
  username: z.string().min(3).max(64).regex(/^[a-zA-Z0-9_-]+$/, {
    message: 'Username may only contain letters, digits, underscores, and dashes',
  }),
  email: z.string().email().optional().nullable(),
  password: z.string().min(8).max(200),
  is_active: z.boolean().optional().default(true),
  is_superuser: z.boolean().optional().default(false),
  roles: RoleArray.optional(),
  permissions: RoleArray.optional(),
});

export const UpdateUserSchema = z.object({
  email: z.string().email().optional().nullable(),
  is_active: z.boolean().optional(),
  is_superuser: z.boolean().optional(),
  roles: RoleArray.optional(),
  permissions: RoleArray.optional(),
});

// --- DTOs (Swagger / class shape) ---

export class ListUsersQueryDto extends createZodDto(ListUsersQuerySchema) {}
export class ListProjectsQueryDto extends createZodDto(ListProjectsQuerySchema) {}
export class ActivityQueryDto extends createZodDto(ActivityQuerySchema) {}
export class CreateUserDto extends createZodDto(CreateUserSchema) {}
export class UpdateUserDto extends createZodDto(UpdateUserSchema) {}

// --- response shapes (used by controllers) ---

export class AdminUserResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() username!: string;
  @ApiProperty({ nullable: true }) email!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty() is_superuser!: boolean;
  @ApiProperty({ type: [String] }) roles!: string[];
  @ApiProperty({ type: [String] }) permissions!: string[];
  @ApiProperty() created_at!: number;
  @ApiProperty() updated_at!: number;
  @ApiProperty({ nullable: true }) last_login!: number | null;
}

export class AdminProjectListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() type!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty({ nullable: true }) owner_username!: string | null;
  @ApiProperty({ nullable: true }) owner_email!: string | null;
  @ApiProperty() created_at!: number;
  @ApiProperty() updated_at!: number;
}

export class AdminProjectDetailDto extends AdminProjectListItemDto {
  @ApiProperty() description!: string | null;
  @ApiProperty() resolution!: string | null;
  @ApiProperty() ratio!: string | null;
  @ApiProperty() style_id!: string | null;
  @ApiProperty() assets_count!: number;
  @ApiProperty() episodes_count!: number;
  @ApiProperty() storyboards_count!: number;
}

export class DashboardStatsDto {
  @ApiProperty({ type: Object }) users!: {
    total: number;
    active: number;
    superuser: number;
  };
  @ApiProperty({ type: Object }) projects!: {
    total: number;
    by_status: Record<string, number>;
  };
}

export class DashboardSystemDto {
  @ApiProperty() node_version!: string;
  @ApiProperty() uptime_seconds!: number;
  @ApiProperty({ type: Object }) memory!: NodeJS.MemoryUsage;
  @ApiProperty() pid!: number;
  @ApiProperty() platform!: string;
}

export class DashboardActivityItemDto {
  @ApiProperty() kind!: 'user' | 'project';
  @ApiProperty() id!: string;
  @ApiProperty() label!: string;
  @ApiProperty() at!: number;
}
