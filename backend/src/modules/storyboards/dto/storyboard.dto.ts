import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

// === JSON list helpers (Prisma stores as JSON; we round-trip as string[]) ===
const StringArray = z.array(z.string()).default([]);
const StringArrayNullable = z.array(z.string()).nullable().default(null);

export const StoryboardAssetRefSchema = z.object({
  asset_id: z.string().min(1).optional(),
  assetId: z.string().min(1).optional(),
  type: z.enum(['character', 'scene', 'prop', 'audio', 'other']).default('other'),
  role: z.string().min(1).default('reference'),
  weight: z.number().optional(),
  media_id: z.string().optional().nullable(),
  mediaId: z.string().optional().nullable(),
  media_url: z.string().optional().nullable(),
  mediaUrl: z.string().optional().nullable(),
  media_type: z.enum(['image', 'video', 'audio', 'text']).optional().nullable(),
  mediaType: z.enum(['image', 'video', 'audio', 'text']).optional().nullable(),
  media_index: z.number().int().min(0).optional().nullable(),
  mediaIndex: z.number().int().min(0).optional().nullable(),
  source: z.enum(['agent', 'ai', 'manual', 'canvas']).optional(),
}).passthrough().refine((ref) => Boolean(ref.asset_id || ref.assetId), {
  message: 'asset_id or assetId is required',
});

export const CreateStoryboardSchema = z.object({
  episode_id: z.string().min(1),
  order_index: z.number().int().min(0).default(0),
  shot: z.string().min(1),
  desc: z.string().min(1),
  duration: z.string().min(1),
  type: z.string().default('image'),

  scene_id: z.string().optional().nullable(),
  character_ids: StringArrayNullable,
  prop_ids: StringArrayNullable,
  asset_refs: z.array(StoryboardAssetRefSchema).optional().nullable(),

  voiceover: z.string().optional().nullable(),
  audio_desc: z.string().optional().nullable(),
  audio_url: z.string().optional().nullable(),
  camera_movement: z.string().optional().nullable(),
  transition: z.string().optional().nullable(),

  camera_angle: z.string().optional().nullable(),
  lens: z.string().optional().nullable(),
  focus: z.string().optional().nullable(),
  lighting: z.string().optional().nullable(),
  color_style: z.string().optional().nullable(),

  location: z.string().optional().nullable(),
  time: z.string().optional().nullable(),

  original_text: z.string().optional().nullable(),
  merge_image_prompt: z.string().optional().nullable(),
  video_prompt: z.string().optional().nullable(),

  image_urls: StringArrayNullable,
  video_urls: StringArrayNullable,
  generations: z.array(z.record(z.unknown())).default([]),
});

export const UpdateStoryboardSchema = CreateStoryboardSchema.partial().omit({
  episode_id: true,
});

export class CreateStoryboardDto extends createZodDto(CreateStoryboardSchema) {}
export class UpdateStoryboardDto extends createZodDto(UpdateStoryboardSchema) {}

export class StoryboardResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() project_id!: string;
  @ApiProperty() episode_id!: string;
  @ApiProperty() order_index!: number;
  @ApiProperty() shot!: string;
  @ApiProperty() desc!: string;
  @ApiProperty() duration!: string;
  @ApiProperty() type!: string;
  @ApiProperty({ nullable: true }) scene_id!: string | null;
  @ApiProperty({ type: [String], nullable: true }) character_ids!: string[] | null;
  @ApiProperty({ type: [String], nullable: true }) prop_ids!: string[] | null;
  @ApiProperty({ type: 'array', nullable: true, items: { type: 'object', additionalProperties: true } })
  asset_refs!: Array<Record<string, unknown>> | null;
  @ApiProperty({ nullable: true }) voiceover!: string | null;
  @ApiProperty({ nullable: true }) audio_desc!: string | null;
  @ApiProperty({ nullable: true }) audio_url!: string | null;
  @ApiProperty({ nullable: true }) camera_movement!: string | null;
  @ApiProperty({ nullable: true }) transition!: string | null;
  @ApiProperty({ nullable: true }) camera_angle!: string | null;
  @ApiProperty({ nullable: true }) lens!: string | null;
  @ApiProperty({ nullable: true }) focus!: string | null;
  @ApiProperty({ nullable: true }) lighting!: string | null;
  @ApiProperty({ nullable: true }) color_style!: string | null;
  @ApiProperty({ nullable: true }) location!: string | null;
  @ApiProperty({ nullable: true }) time!: string | null;
  @ApiProperty({ nullable: true }) original_text!: string | null;
  @ApiProperty({ nullable: true }) merge_image_prompt!: string | null;
  @ApiProperty({ nullable: true }) video_prompt!: string | null;
  @ApiProperty({ type: [String], nullable: true }) image_urls!: string[] | null;
  @ApiProperty({ type: [String], nullable: true }) video_urls!: string[] | null;
  @ApiProperty({ type: 'array', items: { type: 'object', additionalProperties: true } })
  generations!: Array<Record<string, unknown>>;
}
