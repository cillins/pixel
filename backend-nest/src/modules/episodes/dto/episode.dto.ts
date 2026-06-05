import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

export const CreateEpisodeSchema = z.object({
  title: z.string().min(1).max(200),
  order: z.number().int().min(0).default(0),
  desc: z.string().optional().nullable(),
  content: z.string().optional().nullable(),
  status: z.string().default('draft'),
});

export const UpdateEpisodeSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  order: z.number().int().min(0).optional(),
  desc: z.string().optional().nullable(),
  content: z.string().optional().nullable(),
  status: z.string().optional(),
});

export class CreateEpisodeDto extends createZodDto(CreateEpisodeSchema) {}
export class UpdateEpisodeDto extends createZodDto(UpdateEpisodeSchema) {}

export class EpisodeResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() project_id!: string;
  @ApiProperty() order_index!: number;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true }) desc!: string | null;
  @ApiProperty({ nullable: true }) content!: string | null;
  @ApiProperty() status!: string;
}
