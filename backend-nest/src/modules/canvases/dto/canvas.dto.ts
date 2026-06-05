import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

export const CanvasStateSchema = z.object({
  id: z.string().min(1).default('default'),
  projectId: z.string().optional().nullable(),
  nodes: z.array(z.record(z.unknown())).default([]),
  connections: z.array(z.record(z.unknown())).default([]),
  groups: z.array(z.record(z.unknown())).default([]),
  history: z.array(z.record(z.unknown())).default([]),
  history_index: z.number().int().min(0).default(0),
  updated_at: z.number().optional().nullable(),
});

export class CanvasStateDto extends createZodDto(CanvasStateSchema) {}

export class CanvasStateResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty({ nullable: true }) projectId!: string | null;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  nodes!: Array<Record<string, unknown>>;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  connections!: Array<Record<string, unknown>>;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  groups!: Array<Record<string, unknown>>;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  history!: Array<Record<string, unknown>>;
  @ApiProperty() history_index!: number;
  @ApiProperty({ nullable: true }) updated_at!: number | null;
}
