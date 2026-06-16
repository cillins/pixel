/**
 * Asset DTOs — mirrors Python `schemas/asset.py` (149 lines).
 *
 * Union type strategy: a discriminated union on `type` field.
 * Sub-type-specific fields (age/gender/role/location/etc.) are stored
 * in the Prisma `extra_data` JSON column.
 */
import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';

// ── Asset type enum ────────────────────────────────────────────

export const AssetTypeSchema = z.enum(['character', 'scene', 'prop', 'audio', 'other']);
export type AssetType = z.infer<typeof AssetTypeSchema>;

// ── Base fields (shared by all types) ──────────────────────────

const BaseAssetFields = {
  id: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(500),
  desc: z.string().max(5000).default(''),
  tags: z.array(z.string()).default([]),
  image_url: z.string().optional().nullable(),
  image_urls: z.array(z.string()).optional().nullable(),
  video_urls: z.array(z.string()).optional().nullable(),
  image_prompt: z.string().optional().nullable(),
} as const;

// ── Create schemas (discriminated union) ───────────────────────

export const CreateCharacterAssetSchema = z.object({
  type: z.literal('character'),
  ...BaseAssetFields,
  age: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  emotion: z.string().optional().nullable(),
  appearance: z.string().optional().nullable(),
});

export const CreateSceneAssetSchema = z.object({
  type: z.literal('scene'),
  ...BaseAssetFields,
  location: z.string().optional().nullable(),
  time_of_day: z.string().optional().nullable(),
  environment_type: z.string().optional().nullable(),
  weather: z.string().optional().nullable(),
  atmosphere: z.string().optional().nullable(),
});

export const CreatePropAssetSchema = z.object({
  type: z.literal('prop'),
  ...BaseAssetFields,
  usage: z.string().optional().nullable(),
});

export const CreateAudioAssetSchema = z.object({
  type: z.literal('audio'),
  ...BaseAssetFields,
  duration: z.number().int().optional().nullable(),
});

export const CreateOtherAssetSchema = z.object({
  type: z.literal('other'),
  ...BaseAssetFields,
});

export const CreateAssetSchema = z.discriminatedUnion('type', [
  CreateCharacterAssetSchema,
  CreateSceneAssetSchema,
  CreatePropAssetSchema,
  CreateAudioAssetSchema,
  CreateOtherAssetSchema,
]);
export type CreateAssetDto = z.infer<typeof CreateAssetSchema>;

export const BatchCreateAssetSchema = z.array(CreateAssetSchema).min(1).max(500);
export type BatchCreateAssetDto = z.infer<typeof BatchCreateAssetSchema>;

// ── Update schema (all fields optional) ────────────────────────

export const UpdateAssetSchema = z.object({
  name: z.string().min(1).max(500).optional(),
  desc: z.string().max(5000).optional(),
  tags: z.array(z.string()).optional(),
  image_url: z.string().optional().nullable(),
  image_urls: z.array(z.string()).optional().nullable(),
  video_urls: z.array(z.string()).optional().nullable(),
  image_prompt: z.string().optional().nullable(),
  generations: z.array(z.record(z.string(), z.unknown())).optional().nullable(),
  // Sub-type specific
  age: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  role: z.string().optional().nullable(),
  emotion: z.string().optional().nullable(),
  appearance: z.string().optional().nullable(),
  location: z.string().optional().nullable(),
  time_of_day: z.string().optional().nullable(),
  environment_type: z.string().optional().nullable(),
  weather: z.string().optional().nullable(),
  atmosphere: z.string().optional().nullable(),
  usage: z.string().optional().nullable(),
  duration: z.number().int().optional().nullable(),
});
export class UpdateAssetDto extends createZodDto(UpdateAssetSchema) {}

// ── List query ─────────────────────────────────────────────────

export const ListAssetsQuerySchema = z.object({
  asset_type: AssetTypeSchema.optional(),
  search_query: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export class ListAssetsQueryDto extends createZodDto(ListAssetsQuerySchema) {}

// ── Deduplicate request ────────────────────────────────────────

export const DeduplicateAssetsSchema = z.object({
  asset_type: AssetTypeSchema,
  language: z.string().max(50).default('Chinese'),
});
export class DeduplicateAssetsDto extends createZodDto(DeduplicateAssetsSchema) {}

// ── Sub-type fields extraction helpers ─────────────────────────

/** Fields that go into `extra_data` JSON column per asset type. */
const CHARACTER_EXTRA = ['age', 'gender', 'role', 'emotion', 'appearance'] as const;
const SCENE_EXTRA = ['location', 'time_of_day', 'environment_type', 'weather', 'atmosphere'] as const;
const PROP_EXTRA = ['usage'] as const;
const AUDIO_EXTRA = ['duration'] as const;

export function extractExtraData(
  type: AssetType,
  data: Record<string, unknown>,
): Record<string, unknown> | null {
  const keys =
    type === 'character' ? CHARACTER_EXTRA :
    type === 'scene' ? SCENE_EXTRA :
    type === 'prop' ? PROP_EXTRA :
    type === 'audio' ? AUDIO_EXTRA :
    [];

  const extra: Record<string, unknown> = {};
  let hasAny = false;
  for (const k of keys) {
    if (data[k] !== undefined && data[k] !== null) {
      extra[k] = data[k];
      hasAny = true;
    }
  }
  return hasAny ? extra : null;
}

/** Merge extra_data back into the response object. */
export function mergeExtraData(
  asset: Record<string, unknown>,
  extraData: Record<string, unknown> | null,
): Record<string, unknown> {
  if (!extraData) return asset;
  return { ...asset, ...extraData };
}
