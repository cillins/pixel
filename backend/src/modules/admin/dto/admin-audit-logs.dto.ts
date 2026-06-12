import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';

export const AdminListAuditLogsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(100).default(20),
  user_id: z.string().min(1).max(64).optional(),
  action: z.string().min(1).max(128).optional(),
  resource_type: z.string().min(1).max(64).optional(),
  resource_id: z.string().min(1).max(128).optional(),
  start_date: z.string().datetime().optional(),
  end_date: z.string().datetime().optional(),
  sort_by: z.enum(['created_at', 'action', 'username']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
});

export const AdminExportAuditLogsQuerySchema = AdminListAuditLogsQuerySchema.pick({
  user_id: true,
  action: true,
  resource_type: true,
  start_date: true,
  end_date: true,
});

export class AdminListAuditLogsQueryDto extends createZodDto(
  AdminListAuditLogsQuerySchema,
) {}
export class AdminExportAuditLogsQueryDto extends createZodDto(
  AdminExportAuditLogsQuerySchema,
) {}

export class AdminAuditLogListItemDto {
  @ApiProperty() id!: string;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty({ nullable: true }) username!: string | null;
  @ApiProperty() action!: string;
  @ApiProperty({ nullable: true }) resource_type!: string | null;
  @ApiProperty({ nullable: true }) resource_id!: string | null;
  @ApiProperty({ nullable: true }) ip_address!: string | null;
  @ApiProperty() created_at!: string;
}

export class AdminAuditLogDetailDto {
  @ApiProperty() id!: string;
  @ApiProperty({ nullable: true }) user_id!: string | null;
  @ApiProperty({ nullable: true }) username!: string | null;
  @ApiProperty() action!: string;
  @ApiProperty({ nullable: true }) resource_type!: string | null;
  @ApiProperty({ nullable: true }) resource_id!: string | null;
  @ApiProperty({ nullable: true }) ip_address!: string | null;
  @ApiProperty({ nullable: true }) user_agent!: string | null;
  @ApiProperty({ type: Object, nullable: true }) details!: Prisma.JsonValue | null;
  @ApiProperty() created_at!: string;
}

export class AdminAuditLogExportDto {
  @ApiProperty() content!: string;
  @ApiProperty() filename!: string;
}
