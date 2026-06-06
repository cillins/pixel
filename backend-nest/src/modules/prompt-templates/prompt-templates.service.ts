import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PromptTemplatesRepository } from './prompt-templates.repository';

const DEFAULT_CATEGORIES: { value: string; label: string }[] = [
  { value: 'general', label: '通用' },
  { value: 'character', label: '角色' },
  { value: 'scene', label: '场景' },
  { value: 'style', label: '风格' },
  { value: 'camera', label: '镜头' },
  { value: 'lighting', label: '光照' },
  { value: 'quality', label: '画质' },
];

// Mirrors the 8 system presets in
// `backend/src/services/prompt_template_service.py:38`.
const DEFAULT_TEMPLATES: Array<{
  name: string;
  description: string;
  content: string;
  category: string;
  tags: string;
  targetType: string;
}> = [
  {
    name: '高清写实',
    description: '适用于需要高质量写实效果的场景',
    content: '{prompt}, highly detailed, photorealistic, 8k resolution, professional photography, sharp focus, masterpiece',
    category: 'quality',
    tags: '高清,写实,8k',
    targetType: 'image',
  },
  {
    name: '动漫风格',
    description: '日系动漫风格渲染',
    content: '{prompt}, anime style, manga illustration, vibrant colors, clean line art, studio ghibli inspired',
    category: 'style',
    tags: '动漫,日系,插画',
    targetType: 'image',
  },
  {
    name: '赛博朋克',
    description: '未来科幻赛博朋克风格',
    content: '{prompt}, cyberpunk style, neon lights, futuristic city, high tech low life, dystopian atmosphere, glowing accents',
    category: 'style',
    tags: '赛博朋克,科幻,霓虹',
    targetType: 'both',
  },
  {
    name: '电影镜头',
    description: '电影级镜头语言',
    content: '{prompt}, cinematic shot, film grain, dramatic lighting, anamorphic lens, bokeh background, color graded',
    category: 'camera',
    tags: '电影,镜头,cinematic',
    targetType: 'video',
  },
  {
    name: '角色白底',
    description: '适合角色设计的白底图',
    content: '{prompt}, character design, pure white background, professional studio lighting, clean edges, full body portrait',
    category: 'character',
    tags: '角色,白底,设计',
    targetType: 'image',
  },
  {
    name: '自然风景',
    description: '优美的自然风景场景',
    content: '{prompt}, natural landscape, breathtaking scenery, golden hour lighting, atmospheric perspective, nature photography',
    category: 'scene',
    tags: '风景,自然,户外',
    targetType: 'both',
  },
  {
    name: '史诗场景',
    description: '宏大史诗感场景',
    content: '{prompt}, epic scale, grand architecture, dramatic clouds, golden hour, wide angle, concept art style',
    category: 'scene',
    tags: '史诗,宏大,场景',
    targetType: 'both',
  },
  {
    name: '柔光人像',
    description: '柔和光线人像摄影',
    content: '{prompt}, soft lighting portrait, natural light, shallow depth of field, bokeh, flattering shadows, professional photography',
    category: 'lighting',
    tags: '人像,柔光,摄影',
    targetType: 'image',
  },
];

@Injectable()
export class PromptTemplatesService {
  private readonly logger = new Logger(PromptTemplatesService.name);

  constructor(private readonly repo: PromptTemplatesRepository) {}

  /**
   * Idempotent: only inserts the 8 system presets if no system
   * templates exist yet. Mirrors the Python `init_default_templates`
   * behaviour at `prompt_template_service.py:113`.
   */
  async initDefaults() {
    const existing = await this.repo.findSystemTemplateCount();
    if (existing > 0) {
      this.logger.log(`Default templates already initialized (${existing} found)`);
      return { inserted: 0, skipped: existing };
    }
    await this.repo.createMany(
      DEFAULT_TEMPLATES.map((t) => ({
        id: `tmpl-${randomUUID()}`,
        name: t.name,
        description: t.description,
        content: t.content,
        category: t.category,
        tags: t.tags,
        targetType: t.targetType,
        isPublic: true,
      })),
    );
    this.logger.log(`Initialized ${DEFAULT_TEMPLATES.length} default templates`);
    return { inserted: DEFAULT_TEMPLATES.length, skipped: 0 };
  }

  /**
   * Returns the 7 default categories with a per-category template
   * count. Mirrors `get_categories()` at line 302 of the Python.
   */
  async categories() {
    const counts = await this.repo.countByCategory();
    return DEFAULT_CATEGORIES.map((c) => ({
      value: c.value,
      label: c.label,
      count: counts[c.value] ?? 0,
    }));
  }

  async create(userId: string, dto: {
    name: string;
    description?: string | null;
    content: string;
    category: string;
    tags?: string | null;
    targetType: string;
    isPublic: boolean;
  }) {
    const id = `tmpl-${randomUUID()}`;
    const row = await this.repo.create({
      id,
      name: dto.name,
      description: dto.description,
      content: dto.content,
      category: dto.category,
      tags: dto.tags,
      targetType: dto.targetType,
      isPublic: dto.isPublic,
      userId,
    });
    return this.toView(row, userId, new Set());
  }

  async getById(id: string, userId: string) {
    const row = await this.repo.findById(id);
    if (!row) {
      throw new NotFoundException({
        code: '4040',
        message: 'Template not found',
      });
    }
    const favIds = new Set(await this.repo.listFavoriteIds(userId));
    return this.toView(row, userId, favIds);
  }

  async list(args: {
    userId: string;
    category?: string;
    targetType?: string;
    search?: string;
    favoritesOnly?: boolean;
    page: number;
    pageSize: number;
  }) {
    const favIds = await this.repo.listFavoriteIds(args.userId);
    const { items, total } = await this.repo.list({
      userId: args.userId,
      category: args.category,
      targetType: args.targetType,
      search: args.search,
      favoritesOnly: args.favoritesOnly,
      favoriteIds: favIds,
      page: args.page,
      pageSize: args.pageSize,
    });
    const favSet = new Set(favIds);
    return {
      items: items.map((r) => this.toView(r, args.userId, favSet)),
      total,
      page: args.page,
      page_size: args.pageSize,
    };
  }

  /**
   * Partial update. The caller must own the template (user_id == caller)
   * — system templates (user_id = null) are also owned-by-no-one and
   * editable by anyone in Python. We mirror that: any authenticated user
   * can edit a system template. Non-owners get 403.
   */
  async update(id: string, userId: string, patch: Record<string, unknown>) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Template not found',
      });
    }
    if (existing.user_id && existing.user_id !== userId) {
      throw new ForbiddenException({
        code: '4030',
        message: 'Cannot update template created by other users',
      });
    }
    const data: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      // Map DTO field name → DB column name
      const map: Record<string, string> = {
        name: 'name',
        description: 'description',
        content: 'content',
        category: 'category',
        tags: 'tags',
        targetType: 'target_type',
        isPublic: 'is_public',
      };
      const col = map[k];
      if (col) data[col] = v;
    }
    const updated = await this.repo.update(id, data);
    if (!updated) {
      throw new NotFoundException({
        code: '4040',
        message: 'Template not found',
      });
    }
    const favIds = new Set(await this.repo.listFavoriteIds(userId));
    return this.toView(updated, userId, favIds);
  }

  async remove(id: string, userId: string) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Template not found',
      });
    }
    if (existing.user_id && existing.user_id !== userId) {
      throw new ForbiddenException({
        code: '4030',
        message: 'Cannot delete template created by other users',
      });
    }
    return this.repo.hardDelete(id);
  }

  /**
   * Toggle favourite. Returns the new `is_favorite` boolean. Idempotent
   * toggle: if there's a row, delete it; else insert.
   */
  async toggleFavorite(id: string, userId: string) {
    const existing = await this.repo.getFavorite(userId, id);
    if (existing) {
      await this.repo.removeFavorite(userId, id);
      return false;
    }
    await this.repo.addFavorite(userId, id);
    return true;
  }

  /**
   * Render `{prompt}` placeholder against a user-supplied prompt, and
   * increment the template's usage counter. The counter is best-effort —
   * we don't want a usage update failure to break the apply flow.
   */
  async apply(id: string, userPrompt: string) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Template not found',
      });
    }
    // Increment usage; swallow errors so the apply still works.
    this.repo.incrementUsage(id).catch((err) => {
      this.logger.warn(
        `Failed to increment usage for template ${id}: ${(err as Error).message}`,
      );
    });
    return existing.content.replace(/\{prompt\}/g, userPrompt);
  }

  // ===== private mapping =====

  private toView(
    row: {
      id: string;
      name: string;
      description: string | null;
      content: string;
      category: string;
      tags: string | null;
      target_type: string;
      is_public: boolean;
      usage_count: number;
      user_id: string | null;
      created_at: Date | number;
      updated_at: Date | number;
    },
    _userId: string,
    favIds: Set<string>,
  ) {
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      content: row.content,
      category: row.category,
      tags: row.tags,
      target_type: row.target_type,
      is_public: row.is_public,
      usage_count: row.usage_count,
      user_id: row.user_id,
      created_at: this.toUnix(row.created_at),
      updated_at: this.toUnix(row.updated_at),
      is_favorite: favIds.has(row.id),
    };
  }

  private toUnix(t: Date | number): number {
    if (typeof t === 'number') return t;
    return t.getTime() / 1000;
  }
}
