/**
 * Script pipeline data models — TypeScript equivalents of the Python
 * Pydantic models in `backend/src/services/script/models.py`.
 *
 * Each interface has a companion Zod schema for runtime validation
 * of LLM structured-output responses.
 */
import { z } from 'zod';

// ─── NovelSummary ───
export const NovelSummarySchema = z.object({
  title: z.string(),
  summary: z.string(),
});
export type NovelSummary = z.infer<typeof NovelSummarySchema>;

// ─── CharacterExtraction ───
export const CharacterExtractionSchema = z.object({
  name: z.string(),
  desc: z.string(),
  age: z.string().default('Unknown'),
  gender: z.string().default('Unknown'),
  role: z.string().default('Unknown'),
  emotion: z.string().nullable().optional(),
  appearance: z.string().default(''),
  tags: z.array(z.string()).default([]),
  image_prompt: z.string().default(''),
});
export type CharacterExtraction = z.infer<typeof CharacterExtractionSchema>;

export const CharacterListSchema = z.object({
  characters: z.array(CharacterExtractionSchema),
  is_complete: z.boolean().default(true),
  continuation_context: z.string().nullable().optional(),
});
export type CharacterListResult = z.infer<typeof CharacterListSchema>;

// ─── SceneExtraction ───
export const SceneExtractionSchema = z.object({
  name: z.string(),
  desc: z.string(),
  location: z.string().default(''),
  environment_type: z.string().nullable().optional(),
  time_of_day: z.string().default(''),
  weather: z.string().nullable().optional(),
  atmosphere: z.string().default(''),
  tags: z.array(z.string()).default([]),
  image_prompt: z.string().default(''),
});
export type SceneExtraction = z.infer<typeof SceneExtractionSchema>;

export const SceneListSchema = z.object({
  scenes: z.array(SceneExtractionSchema),
  is_complete: z.boolean().default(true),
  continuation_context: z.string().nullable().optional(),
});
export type SceneListResult = z.infer<typeof SceneListSchema>;

// ─── PropExtraction ───
export const PropExtractionSchema = z.object({
  name: z.string(),
  desc: z.string(),
  usage: z.string().default(''),
  tags: z.array(z.string()).default([]),
  image_prompt: z.string().default(''),
});
export type PropExtraction = z.infer<typeof PropExtractionSchema>;

export const PropListSchema = z.object({
  props: z.array(PropExtractionSchema),
  is_complete: z.boolean().default(true),
  continuation_context: z.string().nullable().optional(),
});
export type PropListResult = z.infer<typeof PropListSchema>;

// ─── StoryboardShot ───
export const StoryboardShotSchema = z.object({
  shot_number: z.number().int(),
  shot_title: z.string(),
  visual_description: z.string(),
  dialogue: z.string().nullable().optional(),
  duration: z.string().default('3s'),
  shot_type: z.string().default(''),
  camera_movement: z.string().default(''),
  camera_angle: z.string().default(''),
  lens: z.string().default(''),
  focus: z.string().default(''),
  lighting: z.string().default(''),
  color_style: z.string().default(''),
  transition: z.string().default(''),
  audio_description: z.string().default(''),
  character_list: z.array(z.string()).default([]),
  prop_list: z.array(z.string()).default([]),
  location: z.string().default(''),
  time_of_day: z.string().default(''),
  original_text: z.string().nullable().optional(),
  merge_image_prompt: z.string().default(''),
  video_prompt: z.string().default(''),
});
export type StoryboardShot = z.infer<typeof StoryboardShotSchema>;

export const StoryboardListSchema = z.object({
  storyboards: z.array(StoryboardShotSchema),
  is_complete: z.boolean().default(true),
  continuation_context: z.string().nullable().optional(),
});
export type StoryboardListResult = z.infer<typeof StoryboardListSchema>;

// ─── Deduplication ───
export const MergedAssetSchema = z.object({
  id: z.string(),
  name: z.string(),
  desc: z.string(),
  type: z.string(),
  tags: z.array(z.string()).default([]),
}).passthrough();
export type MergedAsset = z.infer<typeof MergedAssetSchema>;

export const MergeMappingSchema = z.object({
  target_id: z.string(),
  source_ids: z.array(z.string()),
});
export type MergeMapping = z.infer<typeof MergeMappingSchema>;

export const DeduplicationResultSchema = z.object({
  merged_assets: z.array(MergedAssetSchema),
  merge_mapping: z.array(MergeMappingSchema),
});
export type DeduplicationResult = z.infer<typeof DeduplicationResultSchema>;

// ─── Chapter ───
export const ChapterSchema = z.object({
  title: z.string(),
  content: z.string(),
  summary: z.string().nullable().optional(),
});
export type Chapter = z.infer<typeof ChapterSchema>;

export const ChapterListSchema = z.object({
  chapters: z.array(ChapterSchema),
});
export type ChapterListResult = z.infer<typeof ChapterListSchema>;

// ─── StyleRecommendation ───
export const StyleRecommendationSchema = z.object({
  style: z.string().optional(),
  style_name: z.string().optional(),
  reasoning: z.string().default(''),
});
export type StyleRecommendation = z.infer<typeof StyleRecommendationSchema>;

// ─── ScriptDiscussion ───
export const ScriptDiscussionSchema = z.object({
  adaptation_strategy: z.string().default(''),
  episode_structure: z.array(z.string()).default([]),
  character_focus: z.array(z.string()).default([]),
  dialogue_guidelines: z.array(z.string()).default([]),
});
export type ScriptDiscussion = z.infer<typeof ScriptDiscussionSchema>;

// ─── ScreenplayDraft ───
export const ScreenplayDraftSchema = z.object({
  title: z.string(),
  summary: z.string(),
  screenplay: z.string(),
});
export type ScreenplayDraft = z.infer<typeof ScreenplayDraftSchema>;

// ─── LLM chat types ───
export interface LlmChatOptions {
  provider?: string;
  modelName?: string;
  baseUrl?: string;
  apiKey?: string;
}

export interface LlmResponse {
  content: string;
  parsed?: Record<string, unknown> | null;
}

export interface JsonSchemaDefinition {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

// ─── Normalized extraction result ───
export interface NormalizedExtraction {
  items: Record<string, unknown>[];
  is_complete: boolean;
  continuation_context: string;
}
