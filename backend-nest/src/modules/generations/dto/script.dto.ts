import { z } from 'zod';
import { createZodDto } from 'nestjs-zod';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Script-analysis DTOs — field names mirror the Python backend
 * (`backend/src/models/schemas/script.py`) so the frontend's
 * auto-generated API client works with either backend.
 *
 * snake_case is used intentionally to match the OpenAPI spec from
 * the Python FastAPI backend.
 */

// ─── Common base ───
const baseLLMInput = {
  project_id: z.string().min(1).max(64).optional().nullable(),
  provider: z.string().max(100).optional().nullable(),
  model: z.string().max(200).optional().nullable(),
  language: z.string().max(50).optional().default('Chinese'),
  extraParams: z.record(z.string(), z.unknown()).optional().nullable(),
};

// ─── /script/analyze — full pipeline ───
export const ScriptAnalyzeSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  style_id: z.string().max(100).optional().nullable(),
  skip_storyboard: z.boolean().optional().default(false),
  max_input_tokens: z.number().int().optional().nullable(),
});
export class ScriptAnalyzeDto extends createZodDto(ScriptAnalyzeSchema) {}

// ─── /script/summary ───
export const ScriptSummarySchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  global_summary: z.string().max(50_000).optional().nullable(),
});
export class ScriptSummaryDto extends createZodDto(ScriptSummarySchema) {}

// ─── /script/characters ───
export const ScriptCharactersSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  global_summary: z.string().max(50_000).optional().nullable(),
  known_characters: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
});
export class ScriptCharactersDto extends createZodDto(ScriptCharactersSchema) {}

// ─── /script/scenes ───
export const ScriptScenesSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  global_summary: z.string().max(50_000).optional().nullable(),
  known_scenes: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
});
export class ScriptScenesDto extends createZodDto(ScriptScenesSchema) {}

// ─── /script/props ───
export const ScriptPropsSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  global_summary: z.string().max(50_000).optional().nullable(),
  known_props: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
});
export class ScriptPropsDto extends createZodDto(ScriptPropsSchema) {}

// ─── /script/storyboards ───
export const ScriptStoryboardsSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
  known_characters: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
  known_scenes: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
  known_props: z.array(z.record(z.string(), z.unknown())).max(100).optional().nullable(),
});
export class ScriptStoryboardsDto extends createZodDto(ScriptStoryboardsSchema) {}

// ─── /script/split ───
export const ScriptSplitSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(500_000),
  regex_pattern: z.string().max(500).optional().nullable(),
  use_agent: z.boolean().optional().default(false),
});
export class ScriptSplitDto extends createZodDto(ScriptSplitSchema) {}

// ─── /prompt/optimize ───
export const PromptOptimizeSchema = z.object({
  ...baseLLMInput,
  prompt: z.string().min(1).max(4000),
  target_type: z.string().max(50).optional().default('image'),
  template: z.string().max(100).optional().default('general'),
});
export class PromptOptimizeDto extends createZodDto(PromptOptimizeSchema) {}

// ─── /style/recommend ───
export const StyleRecommendSchema = z.object({
  ...baseLLMInput,
  novel_text: z.string().min(1).max(200_000),
});
export class StyleRecommendDto extends createZodDto(StyleRecommendSchema) {}

// ─── Response shapes ───

export class ScriptAnalyzeResponseDto {
  @ApiProperty({ nullable: true }) summary?: unknown;
  @ApiProperty({ type: [Object] }) characters!: unknown[];
  @ApiProperty({ type: [Object] }) scenes!: unknown[];
  @ApiProperty({ type: [Object] }) props!: unknown[];
  @ApiProperty({ type: [Object] }) storyboards!: unknown[];
  @ApiProperty({ type: [Object], nullable: true }) chapters?: unknown[];
  @ApiProperty({ nullable: true }) title?: string;
  @ApiProperty({ nullable: true }) project_id?: string;
}
