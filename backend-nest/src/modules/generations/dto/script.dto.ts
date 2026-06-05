import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 9 script-analysis endpoints, all LLM-bound. They share a common
 * shape: a script / prompt / text payload, optional context (project,
 * style, characters), and an `extra_params` bag.
 *
 * The Python originals live in
 * `backend/src/api/generations/script.py`. They all share the same
 * underlying pipeline (`src/services/script/pipeline/`), just with
 * different LLM "stages" and output schemas. v1 of the NestJS port
 * is a stub — see `ScriptService` for the placeholder behaviour.
 */

const baseScriptInput = {
  script: z.string().max(200_000).optional().nullable(),
  text: z.string().max(200_000).optional().nullable(),
  prompt: z.string().max(8000).optional().nullable(),
  projectId: z.string().min(1).max(64).optional().nullable(),
  storyboardId: z.string().min(1).max(64).optional().nullable(),
  style: z.string().min(1).max(50).optional().nullable(),
  characters: z.array(z.string()).max(50).optional(),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
};

// /script/analyze — full pipeline (summary + characters + scenes +
// props + storyboards). The frontend kicks this off after a script
// is uploaded.
export const ScriptAnalyzeSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
  options: z
    .object({
      enableSummary: z.coerce.boolean().default(true),
      enableCharacters: z.coerce.boolean().default(true),
      enableScenes: z.coerce.boolean().default(true),
      enableProps: z.coerce.boolean().default(true),
      enableStoryboards: z.coerce.boolean().default(true),
    })
    .optional()
    .nullable(),
});
export class ScriptAnalyzeDto extends createZodDto(ScriptAnalyzeSchema) {}

// /script/summary — just the synopsis / genre / tone.
export const ScriptSummarySchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
  maxLength: z.coerce.number().int().min(50).max(2000).default(500),
});
export class ScriptSummaryDto extends createZodDto(ScriptSummarySchema) {}

// /script/characters — extract named characters + brief bios.
export const ScriptCharactersSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
});
export class ScriptCharactersDto extends createZodDto(ScriptCharactersSchema) {}

// /script/scenes — extract scene list with locations, time-of-day, etc.
export const ScriptScenesSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
});
export class ScriptScenesDto extends createZodDto(ScriptScenesSchema) {}

// /script/props — extract props / objects that appear.
export const ScriptPropsSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
});
export class ScriptPropsDto extends createZodDto(ScriptPropsSchema) {}

// /script/storyboards — produce storyboard breakdowns.
export const ScriptStoryboardsSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
  aspectRatio: z
    .string()
    .regex(/^\d+:\d+$/)
    .default('16:9'),
  style: z.string().min(1).max(50).optional().nullable(),
});
export class ScriptStoryboardsDto extends createZodDto(ScriptStoryboardsSchema) {}

// /script/split — chunk a long script into manageable segments.
export const ScriptSplitSchema = z.object({
  ...baseScriptInput,
  script: z.string().min(1).max(200_000),
  maxChunkChars: z.coerce.number().int().min(500).max(20_000).default(4000),
});
export class ScriptSplitDto extends createZodDto(ScriptSplitSchema) {}

// /prompt/optimize — rewrite a user prompt using the LLM for clarity
// and visual specificity.
export const PromptOptimizeSchema = z.object({
  ...baseScriptInput,
  prompt: z.string().min(1).max(4000),
  targetModel: z.string().max(200).optional().nullable(),
  style: z.string().max(50).optional().nullable(),
});
export class PromptOptimizeDto extends createZodDto(PromptOptimizeSchema) {}

// /style/recommend — given a script or prompt, suggest a visual
// style from the catalog.
export const StyleRecommendSchema = z.object({
  ...baseScriptInput,
  script: z.string().max(200_000).optional().nullable(),
  prompt: z.string().max(4000).optional().nullable(),
  topK: z.coerce.number().int().min(1).max(10).default(3),
});
export class StyleRecommendDto extends createZodDto(StyleRecommendSchema) {}

// --- Response shapes (mirrors what `script_service.py` returns) ---

export class ScriptAnalyzeResponseDto {
  @ApiProperty({ nullable: true }) summary?: unknown;
  @ApiProperty({ type: [Object] }) characters!: unknown[];
  @ApiProperty({ type: [Object] }) scenes!: unknown[];
  @ApiProperty({ type: [Object] }) props!: unknown[];
  @ApiProperty({ type: [Object] }) storyboards!: unknown[];
}
