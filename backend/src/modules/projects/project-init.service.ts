/**
 * Project initialization service — orchestrates canvas/script initialization
 * and script-to-canvas conversion.
 *
 * Port of Python:
 *   - `project_initialization_service.py` (212 lines)
 *   - `script_project_initialization_service.py` (67 lines)
 *   - `script_to_canvas_service.py` (93 lines)
 *
 * Uses background-task pattern via `setImmediate()` / promise micro-tasks
 * (equivalent to FastAPI BackgroundTasks). Progress is written to
 * `projects.progress` JSON column and polled by the client.
 */
import { Injectable, Logger } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ProjectsRepository } from './projects.repository';
import { AssetsService } from './assets.service';
import { ScriptService } from '../generations/script.service';
import { ScriptAnalysisPipeline } from '../generations/script/script-pipeline.service';

type ProgressFn = (step: string, percentage: number, message: string, details?: Record<string, unknown>) => void;

@Injectable()
export class ProjectInitService {
  private readonly logger = new Logger(ProjectInitService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsRepository,
    private readonly assets: AssetsService,
    private readonly script: ScriptService,
    private readonly pipeline: ScriptAnalysisPipeline,
  ) {}

  // ════════════════════════════════════════════════════════════
  // POST /projects/initialize-canvas-from-novel
  // ════════════════════════════════════════════════════════════

  async initCanvasFromNovel(
    name: string,
    novelText: string,
    style: string | null | undefined,
    userId: string | null,
  ) {
    const project = await this.createInitializingProject(name, 'canvas', userId);
    const progressCb = this.progressCallback(project.id);

    // Fire-and-forget background task
    setImmediate(() =>
      this.runCanvasPipeline(project.id, novelText, style, progressCb, userId),
    );

    return project;
  }

  private async runCanvasPipeline(
    projectId: string,
    novelText: string,
    style: string | null | undefined,
    progress: ProgressFn,
    userId: string | null,
  ) {
    try {
      progress('starting', 5, '正在启动初始化流程...');
      progress('analyzing', 10, 'AI 正在分析文本...');

      // Use ScriptService.analyze() which handles summarization + extraction + storyboard splitting
      const result = await this.script.analyze(
        { novel_text: novelText, language: 'Chinese', project_id: projectId, skip_storyboard: false },
        userId ?? undefined,
      );

      progress('processing_assets', 70, '正在处理资产数据...');

      // 1. Batch-add assets
      const assetDtos = this.buildAssetDtos(result as unknown as {
        characters: Record<string, unknown>[];
        scenes: Record<string, unknown>[];
        props: Record<string, unknown>[];
        storyboards?: Record<string, unknown>[];
      });
      if (assetDtos.length > 0) {
        await this.assets.batchAddAssets(projectId, assetDtos as any);
      }

      // 2. Create episodes (chapters)
      const chapters = (result.chapters ?? []) as Array<{ id?: string; title: string; content: string; order: number; summary?: string }>;
      const episodeIds = await this.createEpisodes(projectId, chapters);

      // 3. Create storyboards
      const storyboards = result.storyboards as Record<string, unknown>[];
      await this.createStoryboards(projectId, storyboards, episodeIds, {
        characters: result.characters as Record<string, unknown>[],
        scenes: result.scenes as Record<string, unknown>[],
        props: result.props as Record<string, unknown>[],
      });

      // 4. Finalize
      progress('finalizing', 95, '正在保存项目数据...');
      const summaryObj = result.summary as { summary?: string } | undefined;
      await this.projects.update(projectId, {
        description: summaryObj?.summary ?? null,
        status: 'active',
        progress: Prisma.JsonNull,
      });

      this.logger.log(`Canvas initialization completed for project ${projectId}`);
    } catch (err) {
      this.logger.error(`Canvas initialization failed for project ${projectId}: ${(err as Error).message}`, (err as Error).stack);
      await this.markFailed(projectId, (err as Error).message);
    }
  }

  // ════════════════════════════════════════════════════════════
  // POST /projects/initialize-script-from-novel
  // ════════════════════════════════════════════════════════════

  async initScriptFromNovel(
    name: string,
    novelText: string,
    model: string | null | undefined,
    provider: string | null | undefined,
    userId: string | null,
  ) {
    const project = await this.createInitializingProject(name, 'script', userId);
    const progressCb = this.progressCallback(project.id);

    setImmediate(() =>
      this.runScriptPipeline(project.id, novelText, model, provider, progressCb, userId),
    );

    return project;
  }

  private async runScriptPipeline(
    projectId: string,
    novelText: string,
    model: string | null | undefined,
    provider: string | null | undefined,
    progress: ProgressFn,
    userId: string | null,
  ) {
    try {
      progress('starting', 5, '正在启动剧本改编流程...');

      // 1. Split into chapters (regex fast-path)
      const chapters = this.pipeline.splitChaptersRegex(novelText);

      // 2. Global summary
      const summaryCtx = novelText.slice(0, 50_000);
      const summaryRes = await this.pipeline.runSummarization(summaryCtx, 'Chinese');
      const globalSummary = summaryRes.summary;

      // 3. Script discussion (multi-agent debate on adaptation strategy)
      progress('discussing', 20, 'AI 正在讨论改编策略...');
      const discussion = await this.pipeline.runScriptDiscussion(novelText, 'Chinese');
      const adaptationStrategy = String(discussion.adaptation_strategy ?? '');
      const dialogueGuidelines = (discussion.dialogue_guidelines ?? []) as string[];

      // 4. Per-chapter screenplay adaptation
      const episodes: Array<{ title: string; content: string; order: number; summary: string }> = [];
      for (let i = 0; i < chapters.length; i++) {
        const ch = chapters[i];
        const pct = 25 + Math.floor((i / chapters.length) * 65);
        progress('adapting', pct, `正在改编第 ${i + 1}/${chapters.length} 章为剧本...`, {
          chapter_index: i + 1,
          chapters_count: chapters.length,
        });

        try {
          const screenplay = await this.pipeline.runScreenplayAdaptation(
            ch.content,
            globalSummary,
            adaptationStrategy,
            dialogueGuidelines,
            'Chinese',
          );
          episodes.push({
            title: String(screenplay.title ?? ch.title ?? `第 ${i + 1} 集`),
            content: String(screenplay.screenplay ?? ch.content),
            order: i + 1,
            summary: String(screenplay.summary ?? ''),
          });
        } catch (e) {
          this.logger.warn(`Screenplay adaptation for chapter ${i + 1} failed: ${(e as Error).message}`);
          episodes.push({
            title: ch.title || `第 ${i + 1} 集`,
            content: ch.content,
            order: i + 1,
            summary: '',
          });
        }
      }

      // 5. Create episodes in DB
      progress('finalizing', 95, '正在保存剧本项目...');
      for (const ep of episodes) {
        await this.prisma.episodes.create({
          data: {
            id: `ep-${randomUUID()}`,
            project_id: projectId,
            order_index: ep.order,
            title: ep.title,
            desc: ep.summary,
            content: ep.content,
            status: 'draft',
          },
        });
      }

      await this.projects.update(projectId, {
        description: globalSummary,
        status: 'active',
        progress: Prisma.JsonNull,
      });

      this.logger.log(`Script project initialization completed for project ${projectId}`);
    } catch (err) {
      this.logger.error(`Script initialization failed for project ${projectId}: ${(err as Error).message}`, (err as Error).stack);
      await this.markFailed(projectId, (err as Error).message);
    }
  }

  // ════════════════════════════════════════════════════════════
  // POST /projects/:projectId/convert-to-canvas
  // ════════════════════════════════════════════════════════════

  async convertToCanvas(sourceProjectId: string, userId: string | null) {
    // Validate source project
    const source = await this.projects.findById(sourceProjectId, userId);
    if (!source) {
      throw new Error('Project not found or access denied');
    }
    if (source.type !== 'script') {
      throw new Error('Only script projects can be converted to canvas projects');
    }

    // Get episodes of source project
    const episodes = await this.prisma.episodes.findMany({
      where: { project_id: sourceProjectId, deleted_at: null },
      orderBy: { order_index: 'asc' },
    });

    // Create target canvas project
    const target = await this.createInitializingProject(
      `${source.name} - 画布`,
      'canvas',
      userId,
    );

    // Create corresponding episodes in target project
    for (const ep of episodes) {
      await this.prisma.episodes.create({
        data: {
          id: `ep-${randomUUID()}`,
          project_id: target.id,
          order_index: ep.order_index,
          title: ep.title,
          desc: ep.desc,
          content: ep.content,
          status: ep.status ?? 'draft',
        },
      });
    }

    const progressCb = this.progressCallback(target.id);

    setImmediate(() =>
      this.runConversion(source, target.id, episodes, progressCb, userId),
    );

    return target;
  }

  private async runConversion(
    source: { id: string; description: string | null },
    targetProjectId: string,
    episodes: Array<{ id: string; title: string }>,
    progress: ProgressFn,
    userId: string | null,
  ) {
    try {
      const totalEpisodes = episodes.length;
      if (totalEpisodes === 0) {
        await this.projects.update(targetProjectId, {
          description: source.description,
          status: 'active',
          progress: Prisma.JsonNull,
        });
        return;
      }

      progress('preparing', 10, '正在准备画布项目...', { episodes_count: totalEpisodes });

      // Analyze each episode using the shared method on this service
      for (let i = 0; i < episodes.length; i++) {
        const ep = episodes[i];
        const start = 10 + Math.floor((i / totalEpisodes) * 75);
        progress('converting_episode', start, `正在转换第 ${i + 1}/${totalEpisodes} 集为画布素材...`, {
          episode_id: ep.id,
          episode_title: ep.title,
          episode_index: i + 1,
          episodes_count: totalEpisodes,
        });

        try {
          await this.analyzeEpisodeForConversion(targetProjectId, ep.id, userId);
        } catch (e) {
          this.logger.warn(`Episode ${ep.id} analysis failed: ${(e as Error).message}`);
        }

        const end = 10 + Math.floor(((i + 1) / totalEpisodes) * 75);
        progress('converting_episode', end, `第 ${i + 1}/${totalEpisodes} 集转换完成`, {
          episode_id: ep.id,
          episode_index: i + 1,
          episodes_count: totalEpisodes,
        });
      }

      progress('finalizing', 95, '正在完成画布项目整理...');
      await this.projects.update(targetProjectId, {
        description: source.description,
        status: 'active',
        progress: Prisma.JsonNull,
      });
    } catch (err) {
      this.logger.error(`Script to canvas conversion failed: ${(err as Error).message}`, (err as Error).stack);
      await this.markFailed(targetProjectId, (err as Error).message);
    }
  }

  // ════════════════════════════════════════════════════════════
  // Episode analysis (shared with Task 5)
  // ════════════════════════════════════════════════════════════

  /**
   * Analyze a single episode: summary → extract → storyboard splitting.
   * Called during convert-to-canvas and from the episode analyze endpoint.
   */
  async analyzeEpisodeForConversion(
    projectId: string,
    episodeId: string,
    userId: string | null,
  ) {
    const episode = await this.prisma.episodes.findFirst({
      where: { id: episodeId, project_id: projectId, deleted_at: null },
    });
    if (!episode) throw new Error('Episode not found');
    if (!episode.content?.trim()) throw new Error('Episode content is empty');

    const novelText = episode.content;
    const project = await this.projects.findById(projectId);
    const globalSummary = project?.description ?? '';

    // 1. Summary
    try {
      const summaryRes = await this.pipeline.runSummarization(novelText, 'Chinese', globalSummary);
      await this.prisma.episodes.update({
        where: { id: episodeId },
        data: { desc: summaryRes.summary },
      });
    } catch (e) {
      this.logger.error(`Summary extraction failed: ${(e as Error).message}`);
    }

    // 2. Asset extraction (fanout: characters + scenes + props)
    const extractedAssets: Array<{ type: string; name: string; desc: string; [k: string]: unknown }> = [];
    try {
      const { characters, scenes, props } = await this.pipeline.runExtractionFanout(
        novelText, globalSummary, 'Chinese',
      );

      for (const c of characters) {
        extractedAssets.push({
          type: 'character',
          name: String(c.name ?? 'Unknown'),
          desc: String(c.desc ?? `Character ${c.name}`),
          tags: (c.tags ?? []) as string[],
          image_prompt: c.image_prompt as string | undefined,
          ...this.extractSubFields('character', c),
        });
      }
      for (const s of scenes) {
        extractedAssets.push({
          type: 'scene',
          name: String(s.name ?? 'Unknown'),
          desc: String(s.desc ?? `Scene ${s.name}`),
          tags: (s.tags ?? []) as string[],
          image_prompt: s.image_prompt as string | undefined,
          ...this.extractSubFields('scene', s),
        });
      }
      for (const p of props) {
        extractedAssets.push({
          type: 'prop',
          name: String(p.name ?? 'Unknown'),
          desc: String(p.desc ?? `Prop ${p.name}`),
          tags: (p.tags ?? []) as string[],
          image_prompt: p.image_prompt as string | undefined,
          ...this.extractSubFields('prop', p),
        });
      }
    } catch (e) {
      this.logger.error(`Asset extraction failed: ${(e as Error).message}`);
    }

    // 3. Batch-add assets
    if (extractedAssets.length > 0) {
      await this.assets.batchAddAssets(projectId, extractedAssets as any);
    }

    // 4. Storyboard splitting
    try {
      const allAssets = await this.assets.list(projectId, {
        asset_type: undefined,
        search_query: undefined,
        limit: 1000,
        offset: 0,
      });
      const knownAssets = {
        characters: allAssets.items.filter((a) => a.type === 'character') as Record<string, unknown>[],
        scenes: allAssets.items.filter((a) => a.type === 'scene') as Record<string, unknown>[],
        props: allAssets.items.filter((a) => a.type === 'prop') as Record<string, unknown>[],
      };

      const sbResult = await this.pipeline.runStoryboardSplitting(novelText, 'Chinese', knownAssets);

      // Delete existing storyboards for this episode
      await this.prisma.storyboards.updateMany({
        where: { episode_id: episodeId, deleted_at: null },
        data: { deleted_at: Date.now() / 1000 },
      });

      // Create new storyboards
      for (let idx = 0; idx < sbResult.storyboards.length; idx++) {
        const sb = sbResult.storyboards[idx];
        const charIds = this.resolveAssetIds(
          this.toStringArray(sb.character_list ?? sb.characterIds ?? sb.characters),
          knownAssets.characters,
          'name',
        );
        const propIds = this.resolveAssetIds(
          this.toStringArray(sb.prop_list ?? sb.propIds ?? sb.props),
          knownAssets.props,
          'name',
        );
        const sceneId = this.resolveSceneId(
          String(sb.location ?? ''),
          knownAssets.scenes,
        );
        const assetRefs = this.buildAssetRefs({
          sceneId,
          characterIds: charIds,
          propIds,
          source: sb,
        });

        await this.prisma.storyboards.create({
          data: {
            id: `sb-${randomUUID()}`,
            project_id: projectId,
            episode_id: episodeId,
            order_index: this.toPositiveInt(sb.order ?? sb.shot_number, idx + 1),
            shot: String(sb.shot_title ?? sb.shot ?? `Shot ${idx + 1}`),
            desc: String(sb.visual_description ?? sb.desc ?? ''),
            duration: String(sb.duration ?? '3s'),
            type: String(sb.shot_type ?? sb.type ?? 'medium'),
            scene_id: sceneId,
            character_ids: charIds.length > 0 ? (charIds as Prisma.InputJsonValue) : Prisma.JsonNull,
            prop_ids: propIds.length > 0 ? (propIds as Prisma.InputJsonValue) : Prisma.JsonNull,
            asset_refs: assetRefs.length > 0 ? (assetRefs as Prisma.InputJsonValue) : Prisma.JsonNull,
            voiceover: sb.dialogue as string ?? sb.voiceover as string ?? null,
            audio_desc: sb.audio_description as string ?? sb.audioDesc as string ?? null,
            camera_movement: sb.camera_movement as string ?? null,
            camera_angle: sb.camera_angle as string ?? 'Eye Level',
            lens: sb.lens as string ?? 'Standard',
            focus: sb.focus as string ?? 'Deep Focus',
            lighting: sb.lighting as string ?? 'Cinematic Lighting',
            color_style: sb.color_style as string ?? 'Cinematic',
            transition: sb.transition as string ?? null,
            location: sb.location as string ?? null,
            time: sb.time_of_day as string ?? sb.time as string ?? null,
            original_text: sb.original_text as string ?? null,
            merge_image_prompt: sb.merge_image_prompt as string ?? null,
            video_prompt: sb.video_prompt as string ?? null,
            image_urls: Prisma.JsonNull,
            video_urls: Prisma.JsonNull,
          },
        });
      }
    } catch (e) {
      this.logger.error(`Storyboard splitting failed: ${(e as Error).message}`);
    }
  }

  // ════════════════════════════════════════════════════════════
  // Private helpers
  // ════════════════════════════════════════════════════════════

  private async createInitializingProject(name: string, type: string, userId: string | null) {
    return this.projects.create({
      name,
      description: '正在从小说初始化...',
      type,
      userId,
    }).then(async (p) => {
      await this.projects.update(p.id, { status: 'initializing' });
      return { ...p, status: 'initializing' };
    });
  }

  private progressCallback(projectId: string): ProgressFn {
    return (step, percentage, message, details) => {
      // Fire-and-forget — don't await
      this.projects.update(projectId, {
        progress: { current_step: step, percentage, message, details: details ?? {} } as Prisma.InputJsonValue,
      }).catch((e) => this.logger.error(`Failed to update progress: ${(e as Error).message}`));
    };
  }

  private async markFailed(projectId: string, errorMessage: string) {
    try {
      await this.projects.update(projectId, {
        status: 'failed',
        description: `Initialization Failed: ${errorMessage}`,
        progress: Prisma.JsonNull,
      });
    } catch (e) {
      this.logger.error(`Failed to mark project as failed: ${(e as Error).message}`);
    }
  }

  private buildAssetDtos(result: {
    characters: Record<string, unknown>[];
    scenes: Record<string, unknown>[];
    props: Record<string, unknown>[];
    storyboards?: Record<string, unknown>[];
  }) {
    const dtos: Array<Record<string, unknown>> = [];
    const enrichedCharacters = this.enrichCharactersFromStoryboards(result.characters, result.storyboards ?? []);
    for (const c of result.characters) {
      const enriched = enrichedCharacters.get(String(c.name ?? '')) ?? c;
      dtos.push({
        type: 'character',
        id: String(enriched.id ?? randomUUID()),
        name: String(enriched.name ?? 'Unknown'),
        desc: String(enriched.desc ?? ''),
        tags: (enriched.tags ?? []) as string[],
        image_prompt: enriched.image_prompt as string | undefined,
        age: enriched.age,
        gender: enriched.gender,
        role: enriched.role,
        emotion: enriched.emotion,
        appearance: enriched.appearance,
      });
    }
    for (const s of result.scenes) {
      dtos.push({
        type: 'scene',
        id: String(s.id ?? randomUUID()),
        name: String(s.name ?? 'Unknown'),
        desc: String(s.desc ?? ''),
        tags: (s.tags ?? []) as string[],
        image_prompt: s.image_prompt as string | undefined,
        location: s.location,
        time_of_day: s.time_of_day,
        environment_type: s.environment_type,
        weather: s.weather,
        atmosphere: s.atmosphere,
      });
    }
    for (const p of result.props) {
      dtos.push({
        type: 'prop',
        id: String(p.id ?? randomUUID()),
        name: String(p.name ?? 'Unknown'),
        desc: String(p.desc ?? ''),
        tags: (p.tags ?? []) as string[],
        image_prompt: p.image_prompt as string | undefined,
        usage: p.usage,
      });
    }
    return dtos;
  }

  private enrichCharactersFromStoryboards(
    characters: Record<string, unknown>[],
    storyboards: Record<string, unknown>[],
  ): Map<string, Record<string, unknown>> {
    const enriched = new Map<string, Record<string, unknown>>();
    for (const character of characters) {
      const name = String(character.name ?? '').trim();
      if (!name) continue;

      const related = storyboards
        .filter((sb) => this.toStringArray(sb.character_list ?? sb.characterIds ?? sb.characters).some((item) => item === name))
        .sort((a, b) => this.toPositiveInt(a.order ?? a.shot_number, 0) - this.toPositiveInt(b.order ?? b.shot_number, 0));

      if (related.length === 0) {
        enriched.set(name, character);
        continue;
      }

      const visualSnippets = related
        .map((sb) => String(sb.visual_description ?? sb.desc ?? '').trim())
        .filter(Boolean)
        .slice(0, 4);
      const originalSnippets = related
        .map((sb) => String(sb.original_text ?? '').trim())
        .filter(Boolean)
        .slice(0, 2);
      const shotNames = related
        .map((sb) => String(sb.shot_title ?? sb.shot ?? '').trim())
        .filter(Boolean)
        .slice(0, 6);

      const existingDesc = String(character.desc ?? '').trim();
      const isDefaultDesc = !existingDesc || existingDesc === `文本中出现的角色：${name}` || existingDesc === `Character ${name}`;
      const existingAppearance = String(character.appearance ?? '').trim();
      const existingPrompt = String(character.image_prompt ?? '').trim();
      const role = String(character.role ?? '').trim();

      const appearance = existingAppearance || visualSnippets.join('\n');
      const desc = isDefaultDesc
        ? [
            `出现在 ${related.length} 个分镜中：${shotNames.join('、') || name}。`,
            originalSnippets[0] ? `原文线索：${originalSnippets[0]}` : '',
          ].filter(Boolean).join('\n')
        : existingDesc;

      const imagePrompt = existingPrompt || [
        `${name}，角色设定图，白底，全身或半身，保持小说人物特征一致。`,
        appearance,
      ].filter(Boolean).join('\n');

      enriched.set(name, {
        ...character,
        desc,
        appearance,
        image_prompt: imagePrompt,
        role: role && role !== '配角' ? role : related.length >= 3 ? '主要角色' : role || '配角',
      });
    }
    return enriched;
  }

  private async createEpisodes(
    projectId: string,
    chapters: Array<{ id?: string; title: string; content: string; order: number; summary?: string }>,
  ): Promise<Map<string, string>> {
    const episodeIds = new Map<string, string>();
    for (const ch of chapters) {
      const epId = `ep-${randomUUID()}`;
      const chKey = ch.id ?? String(ch.order);
      episodeIds.set(chKey, epId);
      await this.prisma.episodes.create({
        data: {
          id: epId,
          project_id: projectId,
          order_index: ch.order,
          title: ch.title || `Chapter ${ch.order}`,
          desc: ch.summary ?? null,
          content: ch.content,
          status: 'draft',
        },
      });
    }
    return episodeIds;
  }

  private async createStoryboards(
    projectId: string,
    storyboards: Record<string, unknown>[],
    episodeIds: Map<string, string>,
    result: { characters: Record<string, unknown>[]; scenes: Record<string, unknown>[]; props: Record<string, unknown>[] },
  ) {
    const charMap = new Map<string, string>();
    for (const c of result.characters) {
      if (c.name && c.id) charMap.set(String(c.name), String(c.id));
    }
    const sceneMap = new Map<string, string>();
    for (const s of result.scenes) {
      if (s.name && s.id) sceneMap.set(String(s.name), String(s.id));
      if (s.location && s.id) sceneMap.set(String(s.location), String(s.id));
    }
    const propMap = new Map<string, string>();
    for (const p of result.props) {
      if (p.name && p.id) propMap.set(String(p.name), String(p.id));
    }

    // Group storyboards by chapter (using chapter_id or sequential assignment)
    for (let idx = 0; idx < storyboards.length; idx++) {
      const sb = storyboards[idx];
      // Try to find episode for this storyboard
      const chapterId = sb.chapter_id as string | undefined;
      let episodeId: string | null = null;
      if (chapterId && episodeIds.has(chapterId)) {
        episodeId = episodeIds.get(chapterId)!;
      } else {
        // Assign to first episode if available
        const firstEpId = episodeIds.values().next().value;
        episodeId = firstEpId ?? null;
      }
      if (!episodeId) continue;

      const charIds = this.resolveAssetIds(
        this.toStringArray(sb.character_list ?? sb.characterIds ?? sb.characters),
        result.characters,
        'name',
      );
      const propIds = this.resolveAssetIds(
        this.toStringArray(sb.prop_list ?? sb.propIds ?? sb.props),
        result.props,
        'name',
      );
      const sceneId = this.resolveSceneId(String(sb.location ?? ''), result.scenes);
      const assetRefs = this.buildAssetRefs({
        sceneId,
        characterIds: charIds,
        propIds,
        source: sb,
      });

      await this.prisma.storyboards.create({
        data: {
          id: `sb-${randomUUID()}`,
          project_id: projectId,
          episode_id: episodeId,
          order_index: this.toPositiveInt(sb.order ?? sb.shot_number, idx + 1),
          shot: String(sb.shot_title ?? sb.shot ?? `Shot ${idx + 1}`),
          desc: String(sb.visual_description ?? sb.desc ?? ''),
          duration: String(sb.duration ?? '3s'),
          type: String(sb.shot_type ?? sb.type ?? 'medium'),
          scene_id: sceneId,
          character_ids: charIds.length > 0 ? (charIds as Prisma.InputJsonValue) : Prisma.JsonNull,
          prop_ids: propIds.length > 0 ? (propIds as Prisma.InputJsonValue) : Prisma.JsonNull,
          asset_refs: assetRefs.length > 0 ? (assetRefs as Prisma.InputJsonValue) : Prisma.JsonNull,
          voiceover: sb.dialogue as string ?? sb.voiceover as string ?? null,
          audio_desc: sb.audio_description as string ?? sb.audioDesc as string ?? null,
          camera_movement: sb.camera_movement as string ?? null,
          camera_angle: sb.camera_angle as string ?? 'Eye Level',
          lens: sb.lens as string ?? 'Standard',
          focus: sb.focus as string ?? 'Deep Focus',
          lighting: sb.lighting as string ?? 'Cinematic Lighting',
          color_style: sb.color_style as string ?? 'Cinematic',
          transition: sb.transition as string ?? null,
          location: sb.location as string ?? null,
          time: sb.time_of_day as string ?? sb.time as string ?? null,
          original_text: sb.original_text as string ?? null,
          merge_image_prompt: sb.merge_image_prompt as string ?? null,
          video_prompt: sb.video_prompt as string ?? null,
          image_urls: Prisma.JsonNull,
          video_urls: Prisma.JsonNull,
        },
      });
    }
  }

  private resolveAssetIds(names: string[], assets: Record<string, unknown>[], nameField: string): string[] {
    const ids: string[] = [];
    for (const name of names) {
      if (!name) continue;
      const match = assets.find(
        (a) => String(a.name ?? '') === name || String(a.name ?? '').includes(name) || name.includes(String(a.name ?? '')),
      );
      if (match?.id) ids.push(String(match.id));
    }
    return [...new Set(ids)];
  }

  private buildAssetRefs(args: {
    sceneId: string | null;
    characterIds: string[];
    propIds: string[];
    source?: Record<string, unknown>;
  }): Array<Record<string, unknown>> {
    const refs = new Map<string, Record<string, unknown>>();
    const add = (
      assetId: unknown,
      type: string,
      role: string,
      weight = 1,
      extra: Record<string, unknown> = {},
    ) => {
      const id = String(assetId ?? '').trim();
      if (!id) return;
      const key = `${type}:${id}:${role}`;
      if (refs.has(key)) return;
      refs.set(key, {
        asset_id: id,
        type,
        role,
        weight,
        ...extra,
      });
    };

    const sourceRefs = Array.isArray(args.source?.asset_refs)
      ? args.source?.asset_refs as Array<Record<string, unknown>>
      : Array.isArray(args.source?.assetRefs)
        ? args.source?.assetRefs as Array<Record<string, unknown>>
        : [];

    for (const ref of sourceRefs) {
      const assetId = ref.asset_id ?? ref.assetId ?? ref.id;
      const type = String(ref.type ?? ref.asset_type ?? ref.assetType ?? 'other');
      const role = String(ref.role ?? 'reference');
      const weight = typeof ref.weight === 'number' ? ref.weight : Number(ref.weight ?? 1);
      add(assetId, type, role, Number.isFinite(weight) ? weight : 1, {
        media_id: ref.media_id ?? ref.mediaId ?? null,
        media_url: ref.media_url ?? ref.mediaUrl ?? null,
        media_type: ref.media_type ?? ref.mediaType ?? null,
        media_index: ref.media_index ?? ref.mediaIndex ?? null,
        source: ref.source ?? 'agent',
      });
    }

    add(args.sceneId, 'scene', 'location', 1);
    args.characterIds.forEach((id) => add(id, 'character', 'subject', 1));
    args.propIds.forEach((id) => add(id, 'prop', 'key_prop', 0.85));

    return [...refs.values()];
  }

  private resolveSceneId(location: string, scenes: Record<string, unknown>[]): string | null {
    if (!location) return null;
    const match = scenes.find(
      (s) => {
        const name = String(s.name ?? '');
        const sceneLocation = String(s.location ?? '');
        return name === location ||
          sceneLocation === location ||
          (!!name && (name.includes(location) || location.includes(name))) ||
          (!!sceneLocation && (sceneLocation.includes(location) || location.includes(sceneLocation)));
      },
    );
    return match?.id ? String(match.id) : null;
  }

  private toStringArray(value: unknown): string[] {
    if (Array.isArray(value)) {
      return value
        .map((item) => String(item ?? '').trim())
        .filter((item) => item.length > 0);
    }
    if (typeof value === 'string' && value.trim()) return [value.trim()];
    return [];
  }

  private toPositiveInt(value: unknown, fallback: number): number {
    const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }

  private extractSubFields(type: string, data: Record<string, unknown>): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    if (type === 'character') {
      for (const k of ['age', 'gender', 'role', 'emotion', 'appearance']) {
        if (data[k] !== undefined) result[k] = data[k];
      }
    } else if (type === 'scene') {
      for (const k of ['location', 'time_of_day', 'environment_type', 'weather', 'atmosphere']) {
        if (data[k] !== undefined) result[k] = data[k];
      }
    } else if (type === 'prop') {
      if (data.usage !== undefined) result.usage = data.usage;
    } else if (type === 'audio') {
      if (data.duration !== undefined) result.duration = data.duration;
    }
    return result;
  }
}
