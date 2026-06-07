/**
 * Script service — real implementation of the LLM-driven
 * script-analysis pipeline (ported from Python `service.py`, 885 lines).
 *
 * Each endpoint method resolves BYOK, configures the LLM pipeline,
 * and delegates to ScriptAnalysisPipeline.
 */
import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { LlmChatService } from './llm/llm-chat.service';
import { ScriptAnalysisPipeline } from './script/script-pipeline.service';
import { splitChaptersRegex } from './script/utils';
import { UserApiKeysService } from '../user-api-keys/user-api-keys.service';
import {
  PromptOptimizeDto,
  ScriptAnalyzeDto,
  ScriptAnalyzeResponseDto,
  ScriptCharactersDto,
  ScriptPropsDto,
  ScriptScenesDto,
  ScriptSplitDto,
  ScriptStoryboardsDto,
  ScriptSummaryDto,
  StyleRecommendDto,
} from './dto/script.dto';

@Injectable()
export class ScriptService {
  private readonly logger = new Logger(ScriptService.name);

  constructor(
    private readonly llm: LlmChatService,
    private readonly pipeline: ScriptAnalysisPipeline,
    private readonly userApiKeys: UserApiKeysService,
  ) {}

  // ════════════════════════════════════════════════════════════
  // /script/analyze — full pipeline
  // ════════════════════════════════════════════════════════════

  async analyze(dto: ScriptAnalyzeDto, userId?: string): Promise<ScriptAnalyzeResponseDto> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);

    // 1. Split chapters (regex, fast)
    const chapters = splitChaptersRegex(dto.novel_text, null);

    // 2. Global summary
    const summaryCtx = dto.novel_text.slice(0, 50_000);
    const summaryRes = await this.pipeline.runSummarization(summaryCtx, language);
    const globalSummary = summaryRes.summary;
    const title = summaryRes.title || 'Untitled';

    // 3. Extract assets (Map-Reduce for long texts)
    const { characters, scenes, props } = await this.runExtractionPipeline(
      dto.novel_text, chapters, globalSummary, language,
    );

    // Assign IDs
    for (const c of characters) if (!c.id) c.id = randomUUID();
    for (const s of scenes) if (!s.id) s.id = randomUUID();
    for (const p of props) if (!p.id) p.id = randomUUID();

    // 4. Storyboard splitting (per chapter, parallel)
    let storyboards: Record<string, unknown>[] = [];
    if (!dto.skip_storyboard && chapters.length > 0) {
      const knownAssets = { characters, scenes, props };
      const semLimit = 10;
      const chapterSbs = await this.runWithConcurrency(
        chapters.map((ch) => () =>
          this.pipeline.runStoryboardSplitting(ch.content, language, knownAssets),
        ),
        semLimit,
      );
      for (const res of chapterSbs) {
        storyboards.push(...(res.storyboards as Record<string, unknown>[]));
      }
    }

    return {
      summary: { title, summary: globalSummary },
      characters,
      scenes,
      props,
      storyboards,
      chapters: chapters.map((ch, i) => ({ ...ch, id: ch.id ?? randomUUID(), order: i + 1 })),
      title,
      project_id: dto.project_id ?? undefined,
    };
  }

  // ════════════════════════════════════════════════════════════
  // Individual endpoints
  // ════════════════════════════════════════════════════════════

  async summary(dto: ScriptSummaryDto, userId?: string): Promise<{ title: string; summary: string }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    return this.pipeline.runSummarization(dto.novel_text, language, dto.global_summary);
  }

  async characters(dto: ScriptCharactersDto, userId?: string): Promise<{ items: unknown[] }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    const res = await this.pipeline.runExtractionFanout(
      dto.novel_text, dto.global_summary ?? '', language,
      { characters: dto.known_characters as Record<string, unknown>[] | undefined },
    );
    return { items: res.characters };
  }

  async scenes(dto: ScriptScenesDto, userId?: string): Promise<{ items: unknown[] }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    const res = await this.pipeline.runExtractionFanout(
      dto.novel_text, dto.global_summary ?? '', language,
      { scenes: dto.known_scenes as Record<string, unknown>[] | undefined },
    );
    return { items: res.scenes };
  }

  async props(dto: ScriptPropsDto, userId?: string): Promise<{ items: unknown[] }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    const res = await this.pipeline.runExtractionFanout(
      dto.novel_text, dto.global_summary ?? '', language,
      { props: dto.known_props as Record<string, unknown>[] | undefined },
    );
    return { items: res.props };
  }

  async storyboards(dto: ScriptStoryboardsDto, userId?: string): Promise<{ items: unknown[] }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    const knownAssets = {
      characters: dto.known_characters as Record<string, unknown>[] | undefined,
      scenes: dto.known_scenes as Record<string, unknown>[] | undefined,
      props: dto.known_props as Record<string, unknown>[] | undefined,
    };
    const res = await this.pipeline.runStoryboardSplitting(dto.novel_text, language, knownAssets);
    return { items: res.storyboards };
  }

  async split(dto: ScriptSplitDto, userId?: string): Promise<{ chunks: Array<{ title: string; content: string; word_count: number }> }> {
    // Default: regex split (fast, no LLM)
    if (!dto.use_agent) {
      const chapters = splitChaptersRegex(dto.novel_text, dto.regex_pattern);
      return { chunks: chapters };
    }

    // Agent-based splitting
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    try {
      const llmChapters = await this.pipeline.runChapterSplitting(dto.novel_text, language);
      return {
        chunks: llmChapters.map((ch) => ({
          title: String(ch.title ?? 'Untitled'),
          content: String(ch.content ?? ''),
          word_count: String(ch.content ?? '').length,
        })),
      };
    } catch (e) {
      this.logger.warn(`Agent-based splitting failed: ${(e as Error).message}. Fallback to regex.`);
      const chapters = splitChaptersRegex(dto.novel_text, dto.regex_pattern);
      return { chunks: chapters };
    }
  }

  async optimizePrompt(dto: PromptOptimizeDto, userId?: string): Promise<{ prompt: string }> {
    const language = dto.language ?? 'Chinese';
    await this.configureLlm(dto.model, dto.provider, userId);
    const optimized = await this.pipeline.runPromptOptimization(
      dto.prompt, dto.target_type ?? 'image', dto.template ?? 'general', language,
    );
    return { prompt: optimized };
  }

  async recommendStyle(dto: StyleRecommendDto, userId?: string): Promise<{ items: Array<{ id: string; name: string; score: number }> }> {
    await this.configureLlm(dto.model, dto.provider, userId);
    // For now return a basic recommendation (would need style catalog from config)
    const res = await this.pipeline.runStyleRecommendation(dto.novel_text, []);
    return {
      items: [{ id: 'recommended', name: res.styleName, score: 1.0 }],
    };
  }

  // ════════════════════════════════════════════════════════════
  // Private helpers
  // ════════════════════════════════════════════════════════════

  /**
   * Configure LLM with model/provider and BYOK resolution.
   * Priority: env var → user_api_keys table.
   */
  private async configureLlm(
    model?: string | null,
    provider?: string | null,
    userId?: string,
  ): Promise<void> {
    const resolvedProvider = provider ?? this.resolveProviderFromModel(model);

    this.llm.configure({
      provider: resolvedProvider ?? 'dashscope',
      modelName: model ?? undefined,
    });

    // BYOK: try user API key if no env key available
    if (userId && resolvedProvider) {
      const envKey = process.env.DASHSCOPE_API_KEY ?? process.env.OPENAI_API_KEY;
      if (!envKey) {
        const userKey = await this.userApiKeys.getDecryptedKey(userId, resolvedProvider);
        if (userKey) {
          this.llm.setApiKey(userKey);
        }
      }
    }
  }

  private resolveProviderFromModel(model?: string | null): string | null {
    if (!model) return null;
    if (model.includes('/')) return model.split('/', 2)[0];
    if (model.startsWith('qwen')) return 'dashscope';
    if (model.startsWith('gpt') || model.startsWith('dall')) return 'openai';
    return null;
  }

  /**
   * Run extraction pipeline with Map-Reduce for long texts.
   */
  private async runExtractionPipeline(
    novelText: string,
    chapters: Array<{ title: string; content: string; word_count: number }>,
    summary: string,
    language: string,
  ): Promise<{ characters: Record<string, unknown>[]; scenes: Record<string, unknown>[]; props: Record<string, unknown>[] }> {
    // Short text: single pass
    if (novelText.length < 30_000 || chapters.length <= 1) {
      return this.pipeline.runExtractionFanout(novelText, summary, language);
    }

    // Map-Reduce: extract per chapter, then deduplicate
    this.logger.log(`Long text (${novelText.length} chars, ${chapters.length} chapters) — using Map-Reduce extraction`);

    const allChars: Record<string, unknown>[] = [];
    const allScenes: Record<string, unknown>[] = [];
    const allProps: Record<string, unknown>[] = [];

    // Process chapters in batches of 5
    const batchSize = 5;
    for (let i = 0; i < chapters.length; i += batchSize) {
      const batch = chapters.slice(i, i + batchSize);
      const results = await Promise.all(
        batch
          .filter((ch) => ch.content)
          .map((ch) => this.pipeline.runExtractionFanout(ch.content, summary, language)),
      );
      for (const res of results) {
        allChars.push(...res.characters);
        allScenes.push(...res.scenes);
        allProps.push(...res.props);
      }
    }

    // Add type field for deduplicator
    for (const c of allChars) c.type = 'character';
    for (const s of allScenes) s.type = 'scene';
    for (const p of allProps) p.type = 'prop';

    // Deduplicate in parallel
    const [dChars, dScenes, dProps] = await Promise.all([
      this.pipeline.runDeduplication(allChars, 'character', language).catch(() => ({ assets: allChars, idMapping: {} })),
      this.pipeline.runDeduplication(allScenes, 'scene', language).catch(() => ({ assets: allScenes, idMapping: {} })),
      this.pipeline.runDeduplication(allProps, 'prop', language).catch(() => ({ assets: allProps, idMapping: {} })),
    ]);

    return {
      characters: dChars.assets,
      scenes: dScenes.assets,
      props: dProps.assets,
    };
  }

  /**
   * Run tasks with concurrency limit (semaphore).
   */
  private async runWithConcurrency<T>(
    tasks: Array<() => Promise<T>>,
    limit: number,
  ): Promise<T[]> {
    const results: T[] = [];
    const executing: Promise<void>[] = [];

    for (const task of tasks) {
      const p = task()
        .then((result) => { results.push(result); })
        .catch((err) => { this.logger.error(`Task failed: ${(err as Error).message}`); })
        .finally(() => {
          const idx = executing.indexOf(p);
          if (idx >= 0) executing.splice(idx, 1);
        });
      executing.push(p);
      if (executing.length >= limit) {
        await Promise.race(executing);
      }
    }

    await Promise.all(executing);
    return results;
  }
}
