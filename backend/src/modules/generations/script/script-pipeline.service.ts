/**
 * Script analysis pipeline — TypeScript port of
 * `backend/src/services/script/pipeline/core.py` (921 lines).
 *
 * Orchestrates LLM calls for: summarization, character/scene/prop
 * extraction (iterative), deduplication, storyboard splitting,
 * chapter splitting, prompt optimization, and style recommendation.
 */
import { Injectable, Logger } from '@nestjs/common';
import { jsonrepair } from 'jsonrepair';
import { LlmChatService } from '../llm/llm-chat.service';
import {
  CharacterExtractionSchema,
  CharacterListSchema,
  ChapterListSchema,
  DeduplicationResultSchema,
  NovelSummarySchema,
  PropExtractionSchema,
  PropListSchema,
  SceneExtractionSchema,
  SceneListSchema,
  StoryboardShotSchema,
  StoryboardListSchema,
  ScriptDiscussionSchema,
  ScreenplayDraftSchema,
  type JsonSchemaDefinition,
  type LlmResponse,
} from './types';
import {
  buildSummarizerPrompt,
  buildCharacterExtractorPrompt,
  buildSceneExtractorPrompt,
  buildPropExtractorPrompt,
  buildStoryboardArtistPrompt,
  buildDeduplicatorPrompt,
  buildChapterSplitterPrompt,
  getOptimizationPrompt,
  buildScriptDiscussionPrompt,
  buildScreenplayAdaptationPrompt,
} from './prompts';
import { buildContext, formatOptions, splitChaptersRegex } from './utils';

// ─── Default cinematic options (from generation_options.json) ───
const DEFAULTS: Record<string, string[]> = {
  shot_types_zh: ['远景', '全景', '中景', '近景', '特写', '大特写'],
  shot_types_en: ['Extreme Long Shot', 'Long Shot', 'Medium Shot', 'Close-Up', 'Extreme Close-Up'],
  camera_movements_zh: ['固定', '平移', '推拉', '摇移', '跟踪', '升降', '环绕', '手持'],
  camera_movements_en: ['Static', 'Pan', 'Tilt', 'Dolly', 'Tracking', 'Crane', 'Orbit', 'Handheld'],
  camera_angles_zh: ['平视', '仰拍', '俯拍', '鸟瞰', '荷兰角'],
  camera_angles_en: ['Eye Level', 'Low Angle', 'High Angle', 'Bird\'s Eye', 'Dutch Angle'],
  lenses_zh: ['广角', '标准镜头', '长焦', '微距'],
  lenses_en: ['Wide', 'Standard', 'Telephoto', 'Macro'],
  focus_zh: ['深焦', '浅景深', '自动对焦', '手动对焦'],
  focus_en: ['Deep Focus', 'Shallow Depth of Field', 'Auto Focus', 'Manual Focus'],
  lighting_zh: ['自然光', '电影感光效', '高对比', '柔光', '逆光', '黄金时刻'],
  lighting_en: ['Natural Light', 'Cinematic Lighting', 'High Contrast', 'Soft Light', 'Backlight', 'Golden Hour'],
  color_style_zh: ['电影感', '暖色调', '冷色调', '低饱和', '高饱和'],
  color_style_en: ['Cinematic', 'Warm Tone', 'Cool Tone', 'Desaturated', 'Vibrant'],
  transitions_zh: ['硬切', '淡入淡出', '溶解', '擦除', '闪白', '闪黑'],
  transitions_en: ['Cut', 'Fade', 'Dissolve', 'Wipe', 'Flash White', 'Flash Black'],
  character_genders_zh: ['男', '女', '未知'],
  character_genders_en: ['Male', 'Female', 'Unknown'],
  character_roles_zh: ['主角', '配角', '反派', '群众演员'],
  character_roles_en: ['Protagonist', 'Supporting', 'Antagonist', 'Extra'],
  scene_environments_zh: ['室内', '室外', '自然', '城市', '乡村'],
  scene_environments_en: ['Indoor', 'Outdoor', 'Natural', 'Urban', 'Rural'],
  scene_times_zh: ['清晨', '上午', '中午', '下午', '傍晚', '夜晚', '深夜'],
  scene_times_en: ['Dawn', 'Morning', 'Noon', 'Afternoon', 'Dusk', 'Night', 'Late Night'],
  scene_weather_zh: ['晴', '多云', '阴', '雨', '雪', '雾'],
  scene_weather_en: ['Sunny', 'Cloudy', 'Overcast', 'Rainy', 'Snowy', 'Foggy'],
};

@Injectable()
export class ScriptAnalysisPipeline {
  private readonly logger = new Logger(ScriptAnalysisPipeline.name);

  constructor(private readonly llm: LlmChatService) {}

  // ════════════════════════════════════════════════════════════
  // Step 1: Summarization
  // ════════════════════════════════════════════════════════════

  async runSummarization(
    novelText: string,
    language = 'Chinese',
    globalSummary?: string | null,
  ): Promise<{ title: string; summary: string }> {
    const contextInstruction = globalSummary
      ? `Global Novel Summary Context:\n${globalSummary}\n\nFocus on summarizing this specific part.`
      : '';
    const prompt = buildSummarizerPrompt(language, contextInstruction);
    const response = await this.llm.chat(prompt, novelText, zodToJsonSchema(NovelSummarySchema, 'NovelSummary'));

    const parsed = response.parsed as Record<string, unknown> | null;
    if (parsed?.title && parsed?.summary) {
      return { title: String(parsed.title), summary: String(parsed.summary) };
    }

    // Fallback: salvage from content
    const { title, summary } = this.salvageSummary(response);
    return {
      title: (parsed?.title as string) || title || '未命名',
      summary: (parsed?.summary as string) || summary || '',
    };
  }

  // ════════════════════════════════════════════════════════════
  // Step 2: Extraction fanout (parallel characters/scenes/props)
  // ════════════════════════════════════════════════════════════

  async runExtractionFanout(
    text: string,
    summary: string,
    language = 'Chinese',
    knownAssets?: {
      characters?: Record<string, unknown>[];
      scenes?: Record<string, unknown>[];
      props?: Record<string, unknown>[];
    },
    maxIterations = 3,
  ): Promise<{ characters: Record<string, unknown>[]; scenes: Record<string, unknown>[]; props: Record<string, unknown>[] }> {
    const [characters, scenes, props] = await Promise.all([
      this.runIterativeCharacterExtraction(text, summary, language, knownAssets?.characters, maxIterations),
      this.runIterativeSceneExtraction(text, summary, language, knownAssets?.scenes, maxIterations),
      this.runIterativePropExtraction(text, summary, language, knownAssets?.props, maxIterations),
    ]);
    return { characters, scenes, props };
  }

  // ─── Iterative Character Extraction ───

  private async runIterativeCharacterExtraction(
    text: string, summary: string, language: string,
    knownCharacters: Record<string, unknown>[] | undefined, maxIterations: number,
  ): Promise<Record<string, unknown>[]> {
    const allItems: Record<string, unknown>[] = [];
    let currentText = text;

    for (let iter = 1; iter <= maxIterations; iter++) {
      this.logger.log(`Character extraction iteration ${iter}/${maxIterations}`);

      const ctx = buildContext({ globalSummary: summary, knownCharacters });
      const prompt = buildCharacterExtractorPrompt(language, ctx, {
        genderZh: formatOptions(DEFAULTS.character_genders_zh),
        genderEn: formatOptions(DEFAULTS.character_genders_en),
        roleZh: formatOptions(DEFAULTS.character_roles_zh),
        roleEn: formatOptions(DEFAULTS.character_roles_en),
        emotionZh: '""', emotionEn: '""',
      });

      const msgContent = iter === 1
        ? text
        : this.buildContinuationMessage('characters', allItems, text, currentText);

      try {
        const response = await this.llm.chat(prompt, msgContent, zodToJsonSchema(CharacterListSchema, 'CharacterList'));
        const result = this.normalizeExtraction(response, 'characters');

        if (result.items.length === 0) break;
        allItems.push(...result.items);
        if (result.is_complete) break;

        if (result.continuation_context) {
          const remaining = this.extractRemainingText(text, result.continuation_context);
          if (remaining === text || !remaining.trim()) break;
          currentText = remaining;
        } else break;
      } catch (e) {
        this.logger.error(`Character extraction iter ${iter} failed: ${(e as Error).message}`);
        if (iter === 1) throw e;
        break;
      }
    }
    return allItems;
  }

  // ─── Iterative Scene Extraction ───

  private async runIterativeSceneExtraction(
    text: string, summary: string, language: string,
    knownScenes: Record<string, unknown>[] | undefined, maxIterations: number,
  ): Promise<Record<string, unknown>[]> {
    const allItems: Record<string, unknown>[] = [];
    let currentText = text;

    for (let iter = 1; iter <= maxIterations; iter++) {
      this.logger.log(`Scene extraction iteration ${iter}/${maxIterations}`);

      const ctx = buildContext({ globalSummary: summary, knownScenes });
      const prompt = buildSceneExtractorPrompt(language, ctx, {
        envZh: formatOptions(DEFAULTS.scene_environments_zh),
        envEn: formatOptions(DEFAULTS.scene_environments_en),
        timeZh: formatOptions(DEFAULTS.scene_times_zh),
        timeEn: formatOptions(DEFAULTS.scene_times_en),
        weatherZh: formatOptions(DEFAULTS.scene_weather_zh),
        weatherEn: formatOptions(DEFAULTS.scene_weather_en),
      });

      const msgContent = iter === 1
        ? text
        : this.buildContinuationMessage('scenes', allItems, text, currentText);

      try {
        const response = await this.llm.chat(prompt, msgContent, zodToJsonSchema(SceneListSchema, 'SceneList'));
        const result = this.normalizeExtraction(response, 'scenes');

        if (result.items.length === 0) break;
        allItems.push(...result.items);
        if (result.is_complete) break;

        if (result.continuation_context) {
          const remaining = this.extractRemainingText(text, result.continuation_context);
          if (remaining === text || !remaining.trim()) break;
          currentText = remaining;
        } else break;
      } catch (e) {
        this.logger.error(`Scene extraction iter ${iter} failed: ${(e as Error).message}`);
        if (iter === 1) throw e;
        break;
      }
    }
    return allItems;
  }

  // ─── Iterative Prop Extraction ───

  private async runIterativePropExtraction(
    text: string, summary: string, language: string,
    knownProps: Record<string, unknown>[] | undefined, maxIterations: number,
  ): Promise<Record<string, unknown>[]> {
    const allItems: Record<string, unknown>[] = [];
    let currentText = text;

    for (let iter = 1; iter <= maxIterations; iter++) {
      this.logger.log(`Prop extraction iteration ${iter}/${maxIterations}`);

      const ctx = buildContext({ globalSummary: summary, knownProps });
      const prompt = buildPropExtractorPrompt(language, ctx);

      const msgContent = iter === 1
        ? text
        : this.buildContinuationMessage('props', allItems, text, currentText);

      try {
        const response = await this.llm.chat(prompt, msgContent, zodToJsonSchema(PropListSchema, 'PropList'));
        const result = this.normalizeExtraction(response, 'props');

        if (result.items.length === 0) break;
        allItems.push(...result.items);
        if (result.is_complete) break;

        if (result.continuation_context) {
          const remaining = this.extractRemainingText(text, result.continuation_context);
          if (remaining === text || !remaining.trim()) break;
          currentText = remaining;
        } else break;
      } catch (e) {
        this.logger.error(`Prop extraction iter ${iter} failed: ${(e as Error).message}`);
        if (iter === 1) throw e;
        break;
      }
    }
    return allItems;
  }

  // ════════════════════════════════════════════════════════════
  // Step 3: Deduplication
  // ════════════════════════════════════════════════════════════

  async runDeduplication(
    assets: Record<string, unknown>[],
    assetType: string,
    language = 'Chinese',
  ): Promise<{ assets: Record<string, unknown>[]; idMapping: Record<string, string> }> {
    if (!assets || assets.length < 2) {
      return { assets, idMapping: {} };
    }

    const itemsStr = JSON.stringify(assets, null, 2);
    const prompt = buildDeduplicatorPrompt(assetType, language);
    const response = await this.llm.chat(prompt, itemsStr, zodToJsonSchema(DeduplicationResultSchema, 'DeduplicationResult'));
    const data = response.parsed as Record<string, unknown> | null;

    const finalAssets: Record<string, unknown>[] = [];
    const idMapping: Record<string, string> = {};

    if (data) {
      const merged = (data.merged_assets ?? []) as Record<string, unknown>[];
      const mappings = (data.merge_mapping ?? []) as Record<string, unknown>[];
      finalAssets.push(...merged);
      for (const m of mappings) {
        const target = String(m.target_id ?? '');
        const sources = (m.source_ids ?? []) as string[];
        for (const s of sources) {
          if (s !== target) idMapping[s] = target;
        }
      }
    } else {
      finalAssets.push(...assets);
    }

    return { assets: finalAssets, idMapping };
  }

  // ════════════════════════════════════════════════════════════
  // Step 4: Storyboard splitting (iterative, max 10 shots per iter)
  // ════════════════════════════════════════════════════════════

  async runStoryboardSplitting(
    novelText: string,
    language = 'Chinese',
    knownAssets?: { characters?: Record<string, unknown>[]; scenes?: Record<string, unknown>[]; props?: Record<string, unknown>[] },
    maxIterations = 10,
  ): Promise<{ storyboards: Record<string, unknown>[]; isComplete: boolean }> {
    // Build context string
    const contextStr = this.buildAssetContext(knownAssets);
    const langKey = language === 'Chinese' || language === 'zh' ? 'zh' : 'en';

    const prompt = buildStoryboardArtistPrompt(language, contextStr, {
      shotTypes: formatOptions(DEFAULTS[`shot_types_${langKey}`]),
      cameraMovements: formatOptions(DEFAULTS[`camera_movements_${langKey}`]),
      cameraAngles: formatOptions(DEFAULTS[`camera_angles_${langKey}`]),
      lenses: formatOptions(DEFAULTS[`lenses_${langKey}`]),
      focus: formatOptions(DEFAULTS[`focus_${langKey}`]),
      lighting: formatOptions(DEFAULTS[`lighting_${langKey}`]),
      colorStyle: formatOptions(DEFAULTS[`color_style_${langKey}`]),
      transitions: formatOptions(DEFAULTS[`transitions_${langKey}`]),
    });

    const allShots: Record<string, unknown>[] = [];
    let currentText = novelText;
    let isComplete = true;

    for (let iter = 1; iter <= maxIterations; iter++) {
      this.logger.log(`Storyboard iteration ${iter}/${maxIterations}`);

      const msgContent = iter === 1
        ? currentText
        : `Continue generating storyboards from where you left off.

**Previous Progress:**
- Already generated: ${allShots.length} shots
- Last shot number: ${allShots.length > 0 ? (allShots[allShots.length - 1].shot_number ?? allShots.length) : 0}

**Instructions:**
1. Start shot numbering from ${allShots.length + 1}
2. Continue the narrative flow naturally
3. Set is_complete=true ONLY if you finish ALL remaining content

**Remaining Text to Process:**
${currentText}`;

      try {
        const response = await this.llm.chat(prompt, msgContent, zodToJsonSchema(StoryboardListSchema, 'StoryboardList'));
        const data = response.parsed as Record<string, unknown> | null;

        const rawShots = (data?.storyboards ?? []) as Record<string, unknown>[];
        const shots = rawShots
          .map((shot, index) => this.normalizeStoryboardShot(shot, allShots.length + index + 1))
          .filter((shot): shot is Record<string, unknown> => Boolean(shot));
        isComplete = Boolean(data?.is_complete ?? true);
        const continuationContext = String(data?.continuation_context ?? '');

        if (shots.length === 0) break;
        allShots.push(...shots);

        if (isComplete) break;

        if (continuationContext) {
          const remaining = this.extractRemainingText(novelText, continuationContext);
          if (remaining === currentText || !remaining.trim()) break;
          currentText = remaining;
        } else break;
      } catch (e) {
        this.logger.error(`Storyboard iter ${iter} failed: ${(e as Error).message}`);
        if (iter === 1) throw e;
        break;
      }
    }

    return {
      storyboards: allShots.length > 0 ? allShots : this.buildFallbackStoryboards(novelText),
      isComplete,
    };
  }

  // ════════════════════════════════════════════════════════════
  // Step 5: Chapter splitting (LLM + regex fallback)
  // ════════════════════════════════════════════════════════════

  async runChapterSplitting(
    novelText: string,
    language = 'Chinese',
  ): Promise<Record<string, unknown>[]> {
    const prompt = buildChapterSplitterPrompt(language, '');
    const response = await this.llm.chat(prompt, novelText, zodToJsonSchema(ChapterListSchema, 'ChapterList'));
    const data = response.parsed as Record<string, unknown> | null;
    return (data?.chapters ?? []) as Record<string, unknown>[];
  }

  /** Regex chapter splitting (fast, no LLM). */
  splitChaptersRegex(
    novelText: string,
    regexPattern?: string | null,
  ): Array<{ title: string; content: string; word_count: number }> {
    return splitChaptersRegex(novelText, regexPattern);
  }

  // ════════════════════════════════════════════════════════════
  // Prompt optimization & style recommendation
  // ════════════════════════════════════════════════════════════

  async runPromptOptimization(
    prompt: string,
    targetType = 'image',
    template = 'general',
    language = 'Chinese',
  ): Promise<string> {
    const systemPrompt = getOptimizationPrompt(targetType, template, language);
    const response = await this.llm.chat(systemPrompt, prompt);
    return response.content;
  }

  async runStyleRecommendation(
    novelText: string,
    availableStyles: string[],
  ): Promise<{ styleName: string; reasoning: string }> {
    const stylesList = availableStyles.map((s) => `- ${s}`).join('\n');
    const systemPrompt = `You are an expert art director who specializes in visual storytelling.
Analyze a novel and recommend the most suitable art style.

Available styles:
${stylesList}

Respond in JSON format:
{
    "style_name": "Name of the recommended style",
    "reasoning": "Brief explanation"
}`;

    const response = await this.llm.chat(systemPrompt, `Novel text:\n${novelText.slice(0, 5000)}`);

    try {
      const { jsonrepair } = await import('jsonrepair');
      const result = JSON.parse(jsonrepair(response.content));
      return {
        styleName: result.style_name ?? '',
        reasoning: result.reasoning ?? '',
      };
    } catch {
      return {
        styleName: availableStyles[0]?.split(' - ')[0] ?? 'General',
        reasoning: 'Default recommendation due to parsing error',
      };
    }
  }

  // ════════════════════════════════════════════════════════════
  // Script discussion & screenplay adaptation
  // ════════════════════════════════════════════════════════════

  async runScriptDiscussion(novelText: string, language = 'Chinese'): Promise<Record<string, unknown>> {
    const prompt = buildScriptDiscussionPrompt(language);
    const response = await this.llm.chat(prompt, novelText.slice(0, 20000), zodToJsonSchema(ScriptDiscussionSchema, 'ScriptDiscussion'));
    return (response.parsed as Record<string, unknown>) ?? {
      adaptation_strategy: '', episode_structure: [], character_focus: [], dialogue_guidelines: [],
    };
  }

  async runScreenplayAdaptation(
    sourceText: string, globalSummary: string, adaptationStrategy: string,
    dialogueGuidelines: string[], language = 'Chinese',
  ): Promise<Record<string, unknown>> {
    const prompt = buildScreenplayAdaptationPrompt(
      language,
      globalSummary || '无',
      adaptationStrategy || '忠于原著，优先可编辑性。',
      dialogueGuidelines.map((d) => `- ${d}`).join('\n') || '- 保持对白自然。',
    );
    const response = await this.llm.chat(prompt, sourceText.slice(0, 20000), zodToJsonSchema(ScreenplayDraftSchema, 'ScreenplayDraft'));
    return (response.parsed as Record<string, unknown>) ?? {
      title: '未命名剧本', summary: '', screenplay: sourceText,
    };
  }

  // ════════════════════════════════════════════════════════════
  // Private helpers
  // ════════════════════════════════════════════════════════════

  private normalizeExtraction(response: LlmResponse, listKey: string) {
    const data = response.parsed as Record<string, unknown> | null;
    if (!data) return { items: [], is_complete: true, continuation_context: '' };

    const rawItems = data[listKey];
    const items = Array.isArray(rawItems)
      ? rawItems
        .map((item) => this.normalizeAssetItem(item, listKey))
        .filter((item): item is Record<string, unknown> => Boolean(item))
      : [];
    return {
      items,
      is_complete: Boolean(data.is_complete ?? true),
      continuation_context: String(data.continuation_context ?? ''),
    };
  }

  private normalizeAssetItem(item: unknown, listKey: string): Record<string, unknown> | null {
    const type =
      listKey === 'characters' ? 'character' :
      listKey === 'scenes' ? 'scene' :
      listKey === 'props' ? 'prop' :
      'asset';
    const record = this.toRecord(item);
    if (!record) return null;

    const name = this.firstText(record.name, record.title, record.location, record.id);
    if (!name) return null;

    const desc = this.firstText(record.desc, record.description, record.summary, record.visual_description);
    const tags = Array.isArray(record.tags) ? record.tags.map((tag) => String(tag)).filter(Boolean) : [];

    if (type === 'character') {
      const normalized = {
        ...record,
        name,
        desc: desc || `文本中出现的角色：${name}`,
        age: this.firstText(record.age, record.age_range) || '未知',
        gender: this.firstText(record.gender, record.sex) || '未知',
        role: this.firstText(record.role, record.role_type, record.identity) || '配角',
        emotion: this.firstText(record.emotion, record.mood) || undefined,
        appearance: this.firstText(record.appearance, record.look, record.visual, record.visual_description, record.description) || desc || '',
        tags,
        image_prompt: this.firstText(record.image_prompt, record.imagePrompt, record.prompt, record.visual_prompt) || '',
      };
      return CharacterExtractionSchema.parse(normalized);
    }

    if (type === 'scene') {
      const normalized = {
        ...record,
        name,
        desc: desc || `文本中出现的场景：${name}`,
        location: this.firstText(record.location, record.place, record.name) || name,
        environment_type: this.firstText(record.environment_type, record.environmentType, record.type) || undefined,
        time_of_day: this.firstText(record.time_of_day, record.timeOfDay, record.time) || '',
        weather: this.firstText(record.weather) || undefined,
        atmosphere: this.firstText(record.atmosphere, record.mood) || '',
        tags,
        image_prompt: this.firstText(record.image_prompt, record.imagePrompt, record.prompt, record.visual_prompt) || '',
      };
      return SceneExtractionSchema.parse(normalized);
    }

    if (type === 'prop') {
      const normalized = {
        ...record,
        name,
        desc: desc || `文本中出现的重要道具：${name}`,
        usage: this.firstText(record.usage, record.function, record.purpose) || '',
        tags,
        image_prompt: this.firstText(record.image_prompt, record.imagePrompt, record.prompt, record.visual_prompt) || '',
      };
      return PropExtractionSchema.parse(normalized);
    }

    return { ...record, name, desc };
  }

  private normalizeStoryboardShot(item: unknown, fallbackOrder: number): Record<string, unknown> | null {
    const record = this.toRecord(item);
    if (!record) return null;

    const shotNumber = this.toPositiveInt(record.shot_number ?? record.order ?? record.index, fallbackOrder);
    const title = this.firstText(record.shot_title, record.shot, record.title, record.name) || `Shot ${shotNumber}`;
    const visualDescription = this.firstText(
      record.visual_description,
      record.desc,
      record.description,
      record.visual,
      record.original_text,
    );
    const originalText = this.firstText(record.original_text, record.source_text, record.text);
    const meaningfulText = visualDescription || originalText;

    if (!meaningfulText && title === `Shot ${shotNumber}`) return null;

    const normalized = {
      ...record,
      shot_number: shotNumber,
      shot_title: title,
      visual_description: meaningfulText || title,
      dialogue: this.firstText(record.dialogue, record.voiceover, record.line) || undefined,
      duration: this.firstText(record.duration) || '3s',
      shot_type: this.firstText(record.shot_type, record.shotType, record.type) || '中景',
      camera_movement: this.firstText(record.camera_movement, record.cameraMovement) || '固定',
      camera_angle: this.firstText(record.camera_angle, record.cameraAngle) || '平视',
      lens: this.firstText(record.lens) || '标准镜头',
      focus: this.firstText(record.focus) || '深焦',
      lighting: this.firstText(record.lighting) || '电影感光效',
      color_style: this.firstText(record.color_style, record.colorStyle) || '电影感',
      transition: this.firstText(record.transition) || '硬切',
      audio_description: this.firstText(record.audio_description, record.audioDesc) || '',
      character_list: this.toStringArray(record.character_list ?? record.characterIds ?? record.characters),
      prop_list: this.toStringArray(record.prop_list ?? record.propIds ?? record.props),
      location: this.firstText(record.location, record.scene, record.scene_name) || '',
      time_of_day: this.firstText(record.time_of_day, record.timeOfDay, record.time) || '',
      original_text: originalText || undefined,
      merge_image_prompt: this.firstText(record.merge_image_prompt, record.mergeImagePrompt, record.image_prompt) || meaningfulText || title,
      video_prompt: this.firstText(record.video_prompt, record.videoPrompt) || meaningfulText || title,
    };

    return StoryboardShotSchema.parse(normalized);
  }

  private buildFallbackStoryboards(text: string): Record<string, unknown>[] {
    const chunks = text
      .split(/(?<=[。！？!?])\s*/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 10);

    return chunks.map((chunk, index) => ({
      shot_number: index + 1,
      shot_title: `分镜 ${index + 1}`,
      visual_description: chunk,
      dialogue: null,
      duration: '3s',
      shot_type: '中景',
      camera_movement: '固定',
      camera_angle: '平视',
      lens: '标准镜头',
      focus: '深焦',
      lighting: '电影感光效',
      color_style: '电影感',
      transition: '硬切',
      audio_description: '',
      character_list: [],
      prop_list: [],
      location: '',
      time_of_day: '',
      original_text: chunk,
      merge_image_prompt: chunk,
      video_prompt: chunk,
    }));
  }

  private toRecord(item: unknown): Record<string, unknown> | null {
    if (typeof item === 'string') {
      const parsed = this.parseStructuredString(item);
      if (parsed) return parsed;
      const name = item.trim();
      return name ? { name } : null;
    }
    if (!item || typeof item !== 'object') return null;
    return { ...(item as Record<string, unknown>) };
  }

  private parseStructuredString(value: string): Record<string, unknown> | null {
    const text = value.trim();
    if (!text || (!text.startsWith('{') && !text.startsWith('['))) return null;

    const normalized = text
      .replace(/\bNone\b/g, 'null')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false');

    try {
      const parsed = JSON.parse(jsonrepair(normalized)) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }

    return null;
  }

  private firstText(...values: unknown[]): string {
    for (const value of values) {
      if (typeof value === 'string' && value.trim()) return value.trim();
      if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    }
    return '';
  }

  private toStringArray(value: unknown): string[] {
    if (Array.isArray(value)) return value.map((item) => this.firstText(item)).filter(Boolean);
    const text = this.firstText(value);
    return text ? [text] : [];
  }

  private toPositiveInt(value: unknown, fallback: number): number {
    const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  private salvageSummary(response: LlmResponse): { title: string; summary: string } {
    const content = (response.content ?? '').trim();
    if (!content) return { title: '', summary: '' };
    const lines = content.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return { title: '', summary: '' };
    if (lines.length === 1) return { title: '未命名', summary: lines[0] };
    return { title: lines[0], summary: lines.slice(1).join('\n') };
  }

  private buildContinuationMessage(
    assetType: string, allItems: Record<string, unknown>[],
    fullText: string, remainingText: string,
  ): string {
    const processedLen = fullText.length - remainingText.length;
    const snippet = processedLen > 0 ? fullText.slice(Math.max(0, processedLen - 100), processedLen) : '';
    const names = allItems.slice(0, 20).map((i) => String(i.name ?? '')).join(', ');
    return `Continue extracting ${assetType} from the FULL TEXT below.

**IMPORTANT INSTRUCTIONS:**
1. You have already processed the text up to this position: "...${snippet}"
2. DO NOT re-extract ${assetType} that are already in the list below
3. Continue extraction from where you left off

**Already extracted ${allItems.length} ${assetType}**:
${names}${allItems.length > 20 ? '...' : ''}

**FULL TEXT** (continue extraction from the marked position):
${fullText}`;
  }

  private extractRemainingText(originalText: string, continuationContext: string): string {
    // Try "下一步要处理的文本" markers
    const nextMarkers = ['Next text to process:', '下一步要处理的文本：', '下一步要处理的文本:'];
    for (const marker of nextMarkers) {
      if (continuationContext.includes(marker)) {
        const after = continuationContext.split(marker)[1]?.trim();
        const firstLine = after?.split('\n')[0]?.trim().replace(/^["']|["']$/g, '') ?? '';
        if (firstLine && originalText.includes(firstLine)) {
          const idx = originalText.indexOf(firstLine);
          return originalText.slice(idx);
        }
      }
    }

    // Fallback: try "最后处理的文本" markers
    const lastMarkers = ['Last processed text:', '最后处理的文本：', '最后处理的文本:'];
    for (const marker of lastMarkers) {
      if (continuationContext.includes(marker)) {
        const after = continuationContext.split(marker)[1]?.trim();
        const firstLine = after?.split('\n')[0]?.trim().replace(/^["']|["']$/g, '') ?? '';
        if (firstLine && originalText.includes(firstLine)) {
          const idx = originalText.indexOf(firstLine) + firstLine.length;
          return originalText.slice(idx).trim();
        }
      }
    }

    this.logger.warn(`Could not parse continuation_context, returning original text`);
    return originalText;
  }

  private buildAssetContext(knownAssets?: {
    characters?: Record<string, unknown>[];
    scenes?: Record<string, unknown>[];
    props?: Record<string, unknown>[];
  }): string {
    if (!knownAssets) return 'No existing assets provided.';

    const parts: string[] = [];

    if (knownAssets.characters?.length) {
      parts.push('**Characters:**');
      for (const c of knownAssets.characters) {
        let info = `- ${c.name ?? 'Unknown'}: ${c.desc ?? ''}`;
        if (c.appearance) info += `\n  Appearance: ${c.appearance}`;
        if (c.image_prompt) info += `\n  Visual Prompt: ${c.image_prompt}`;
        parts.push(info);
      }
    }

    if (knownAssets.scenes?.length) {
      parts.push('\n**Scenes:**');
      for (const s of knownAssets.scenes) {
        let info = `- ${s.name ?? 'Unknown'}: ${s.desc ?? ''}`;
        if (s.location) info += `\n  Location: ${s.location}`;
        if (s.image_prompt) info += `\n  Visual Prompt: ${s.image_prompt}`;
        parts.push(info);
      }
    }

    if (knownAssets.props?.length) {
      parts.push('\n**Props:**');
      for (const p of knownAssets.props) {
        let info = `- ${p.name ?? 'Unknown'}: ${p.desc ?? ''}`;
        if (p.image_prompt) info += `\n  Visual Prompt: ${p.image_prompt}`;
        parts.push(info);
      }
    }

    return parts.join('\n') || 'No existing assets provided.';
  }
}

// ─── Helper: Zod → JSON Schema (for function calling) ───

function zodToJsonSchema(zodSchema: { _def: unknown }, name: string): JsonSchemaDefinition {
  // Use zod's built-in toJSONSchema (available in zod 3.x via zod-to-json-schema)
  // Since we don't have zod-to-json-schema, we'll use a manual approach
  // based on the schema shape
  const shape = extractZodShape(zodSchema);
  return {
    name,
    description: `Structured output for ${name}`,
    parameters: {
      type: 'object',
      properties: shape,
      required: Object.keys(shape),
    },
  };
}

function extractZodShape(schema: { _def: unknown }): Record<string, unknown> {
  // Walk the zod schema to produce a simplified JSON Schema
  const def = schema._def as Record<string, unknown>;

  if (def.typeName === 'ZodObject') {
    const shapeFn = def.shape as (() => Record<string, { _def: unknown }>);
    const shape = typeof shapeFn === 'function' ? shapeFn() : shapeFn;
    if (!shape) return {};
    const props: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(shape)) {
      props[key] = zodFieldToJson(val);
    }
    return props;
  }

  // ZodEffects (from .passthrough, .transform, etc.)
  if (def.typeName === 'ZodEffects' && def.schema) {
    return extractZodShape(def.schema as { _def: unknown });
  }

  return {};
}

function zodFieldToJson(field: { _def: unknown }): Record<string, unknown> {
  const def = field._def as Record<string, unknown>;
  const typeName = def.typeName as string;

  switch (typeName) {
    case 'ZodString':
      return { type: 'string' };
    case 'ZodNumber':
      return { type: 'number' };
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodArray': {
      const inner = def.type as { _def: unknown };
      return { type: 'array', items: zodFieldToJson(inner) };
    }
    case 'ZodOptional':
    case 'ZodNullable':
    case 'ZodDefault': {
      const inner = def.innerType as { _def: unknown };
      return inner ? zodFieldToJson(inner) : { type: 'string' };
    }
    case 'ZodEnum': {
      const values = def.values as string[];
      return { type: 'string', enum: values };
    }
    default:
      return { type: 'string' };
  }
}
