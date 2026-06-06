import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Prisma wrapper for the `prompt_templates` + `prompt_template_favorites`
 * tables. Mirrors `backend/src/services/prompt_template_service.py`
 * (356 lines, 8 static methods) but stripped to the surface the
 * controller actually needs.
 *
 * NOTE: `prompt_templates.created_at` / `updated_at` are `DateTime`
 * columns (not `Float` like tasks/users), so we always write JS Date
 * objects and convert back to Unix seconds in the service layer's
 * `toView`.
 */
@Injectable()
export class PromptTemplatesRepository {
  private readonly prisma = new PrismaClient();

  async findById(id: string) {
    return this.prisma.prompt_templates.findUnique({ where: { id } });
  }

  async findSystemTemplateCount(): Promise<number> {
    return this.prisma.prompt_templates.count({ where: { user_id: null } });
  }

  async create(args: {
    id: string;
    name: string;
    description?: string | null;
    content: string;
    category: string;
    tags?: string | null;
    targetType: string;
    isPublic: boolean;
    userId?: string | null;
  }) {
    const now = new Date();
    return this.prisma.prompt_templates.create({
      data: {
        id: args.id,
        name: args.name,
        description: args.description ?? null,
        content: args.content,
        category: args.category,
        tags: args.tags ?? null,
        target_type: args.targetType,
        is_public: args.isPublic,
        usage_count: 0,
        user_id: args.userId ?? null,
        created_at: now,
        updated_at: now,
      },
    });
  }

  async createMany(rows: Array<{
    id: string;
    name: string;
    description?: string | null;
    content: string;
    category: string;
    tags?: string | null;
    targetType: string;
    isPublic: boolean;
  }>) {
    // createMany is supported on Postgres (current target). On SQLite
    // pre-3.7.2 it's not, but we're not on SQLite for the dev DB.
    const now = new Date();
    await this.prisma.prompt_templates.createMany({
      data: rows.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description ?? null,
        content: r.content,
        category: r.category,
        tags: r.tags ?? null,
        target_type: r.targetType,
        is_public: r.isPublic,
        usage_count: 0,
        user_id: null,
        created_at: now,
        updated_at: now,
      })),
      skipDuplicates: true,
    });
  }

  async update(id: string, data: Prisma.prompt_templatesUpdateInput) {
    try {
      return await this.prisma.prompt_templates.update({
        where: { id },
        data: { ...data, updated_at: new Date() },
      });
    } catch {
      return null;
    }
  }

  async hardDelete(id: string): Promise<boolean> {
    try {
      // Delete dependent favorites first — there's no ON DELETE CASCADE
      // on prompt_template_favorites (Prisma shows it as NoAction).
      await this.prisma.prompt_template_favorites.deleteMany({ where: { template_id: id } });
      await this.prisma.prompt_templates.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async list(args: {
    userId: string;
    category?: string;
    targetType?: string;
    search?: string;
    favoriteIds?: string[];
    favoritesOnly?: boolean;
    page: number;
    pageSize: number;
  }) {
    const where: Prisma.prompt_templatesWhereInput = {
      // Public templates OR owned by the caller.
      OR: [{ is_public: true }, { user_id: args.userId }],
    };
    if (args.category) where.category = args.category;
    if (args.targetType) {
      where.target_type = { in: [args.targetType, 'both'] };
    }
    if (args.search) {
      where.OR = [
        ...((where.OR as Prisma.prompt_templatesWhereInput[]) ?? []),
        { name: { contains: args.search } },
        { description: { contains: args.search } },
        { tags: { contains: args.search } },
      ];
    }
    if (args.favoritesOnly && args.favoriteIds?.length) {
      where.id = { in: args.favoriteIds };
    }
    const [items, total] = await Promise.all([
      this.prisma.prompt_templates.findMany({
        where,
        orderBy: { usage_count: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
      }),
      this.prisma.prompt_templates.count({ where }),
    ]);
    return { items, total };
  }

  async listFavoriteIds(userId: string): Promise<string[]> {
    const rows = await this.prisma.prompt_template_favorites.findMany({
      where: { user_id: userId },
      select: { template_id: true },
    });
    return rows.map((r) => r.template_id);
  }

  async getFavorite(userId: string, templateId: string) {
    return this.prisma.prompt_template_favorites.findFirst({
      where: { user_id: userId, template_id: templateId },
    });
  }

  async addFavorite(userId: string, templateId: string): Promise<void> {
    await this.prisma.prompt_template_favorites.create({
      data: {
        id: `fav-${crypto.randomUUID()}`,
        user_id: userId,
        template_id: templateId,
        created_at: new Date(),
      },
    });
  }

  async removeFavorite(userId: string, templateId: string): Promise<void> {
    await this.prisma.prompt_template_favorites
      .deleteMany({ where: { user_id: userId, template_id: templateId } })
      .catch(() => {
        // ignore — already gone
      });
  }

  async incrementUsage(id: string): Promise<void> {
    // Postgres-friendly raw increment. Using $executeRaw because Prisma's
    // typed increment on optional numeric fields is brittle across versions.
    await this.prisma.$executeRaw`
      UPDATE prompt_templates
      SET usage_count = usage_count + 1, updated_at = NOW()
      WHERE id = ${id}
    `;
  }

  async countByCategory(): Promise<Record<string, number>> {
    const rows = await this.prisma.prompt_templates.groupBy({
      by: ['category'],
      _count: { _all: true },
    });
    return Object.fromEntries(rows.map((r) => [r.category, r._count._all]));
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
