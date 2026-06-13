import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

const DEFAULT_TOTAL_CAPACITY = 100 * 1024 * 1024 * 1024; // 100 GB
const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.webm', '.mp3', '.wav'];

/**
 * Admin storage service — now uses file_assets table for real storage statistics.
 */
@Injectable()
export class AdminStorageService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const [fileCount, usedSpaceAgg, byTypeRaw] = await Promise.all([
      this.prisma.file_assets.count({ where: { deleted_at: null } }),
      this.prisma.file_assets.aggregate({
        where: { deleted_at: null },
        _sum: { size_bytes: true },
      }),
      this.prisma.file_assets.groupBy({
        by: ['mime_type'],
        where: { deleted_at: null },
        _count: { id: true },
        _sum: { size_bytes: true },
      }),
    ]);

    const usedSpace = Number(usedSpaceAgg._sum.size_bytes ?? 0);

    // Aggregate by media category
    const byType: Record<string, { count: number; size: number }> = {};
    for (const item of byTypeRaw) {
      const category = this.getMimeCategory(item.mime_type);
      if (!byType[category]) {
        byType[category] = { count: 0, size: 0 };
      }
      byType[category].count += item._count.id;
      byType[category].size += Number(item._sum.size_bytes ?? 0);
    }

    return {
      total_capacity: DEFAULT_TOTAL_CAPACITY,
      used_space: usedSpace,
      file_count: fileCount,
      usage_percent: DEFAULT_TOTAL_CAPACITY > 0
        ? (usedSpace / DEFAULT_TOTAL_CAPACITY) * 100
        : 0,
      by_type: byType,
    };
  }

  private getMimeCategory(mimeType: string | null): string {
    if (!mimeType) return 'other';
    if (mimeType.startsWith('image/')) return 'images';
    if (mimeType.startsWith('video/')) return 'videos';
    if (mimeType.startsWith('audio/')) return 'audio';
    return 'other';
  }

  async listFiles(args: {
    page: number;
    pageSize: number;
    userId?: string;
    projectId?: string;
    search?: string;
  }) {
    const where: Prisma.projectsWhereInput = {
      deleted_at: null,
    };
    if (args.userId) where.user_id = args.userId;
    if (args.projectId) where.id = args.projectId;
    if (args.search) {
      where.name = { contains: args.search };
    }
    const [items, total] = await Promise.all([
      this.prisma.projects.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
        include: {
          users: { select: { username: true } },
          _count: { select: { assets: { where: { deleted_at: null } } } },
        },
      }),
      this.prisma.projects.count({ where }),
    ]);
    return {
      items: items.map((p) => ({
        id: p.id,
        path: `/projects/${p.id}`,
        size: 0, // not stored; matches Python
        user_id: p.user_id ?? '',
        username: p.users?.username ?? null,
        project_id: p.id,
        project_name: p.name,
        created_at: p.created_at,
        asset_count: p._count.assets,
      })),
      total,
    };
  }

  async userRanking(args: { page: number; pageSize: number }) {
    // Group projects by user_id, count. Mirrors the SQL in the Python
    // port (`storage_admin.py:177-181`) but expressed as Prisma.
    const grouped = await this.prisma.projects.groupBy({
      by: ['user_id'],
      where: { deleted_at: null, user_id: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { id: 'desc' } },
    });
    const total = grouped.length;
    const paged = grouped.slice(
      (args.page - 1) * args.pageSize,
      args.page * args.pageSize,
    );
    // Resolve usernames in one query (avoid N+1).
    const userIds = paged.map((g) => g.user_id).filter((id): id is string => !!id);
    const users = userIds.length
      ? await this.prisma.users.findMany({
          where: { id: { in: userIds } },
          select: { id: true, username: true },
        })
      : [];
    const usernameById = new Map(users.map((u) => [u.id, u.username]));
    return {
      items: paged.map((g, idx) => ({
        user_id: g.user_id ?? '',
        username: usernameById.get(g.user_id ?? '') ?? '(unknown)',
        storage_used: 0, // not tracked per-user; matches Python
        file_count: g._count._all,
        rank: (args.page - 1) * args.pageSize + idx + 1,
      })),
      total,
    };
  }

  async cleanup(dryRun: boolean) {
    // "Orphan" = an asset whose project is soft-deleted (deleted_at != null).
    // We use the indexed `deleted_at` column to keep this O(orphan count).
    const orphanProjectIds = (
      await this.prisma.projects.findMany({
        where: { deleted_at: { not: null } },
        select: { id: true },
      })
    ).map((p) => p.id);
    const orphanAssetCount = orphanProjectIds.length
      ? await this.prisma.assets.count({
          where: { project_id: { in: orphanProjectIds }, deleted_at: null },
        })
      : 0;
    if (dryRun || orphanProjectIds.length === 0) {
      return {
        orphan_count: orphanAssetCount,
        deleted_count: 0,
        deleted_size: 0,
        dry_run: dryRun,
        message: dryRun
          ? `Dry run: would inspect ${orphanProjectIds.length} soft-deleted projects (${orphanAssetCount} assets)`
          : 'No soft-deleted projects found',
      };
    }
    // Real cleanup: hard-delete assets of soft-deleted projects.
    const deleted = await this.prisma.assets.deleteMany({
      where: { project_id: { in: orphanProjectIds }, deleted_at: null },
    });
    return {
      orphan_count: orphanAssetCount,
      deleted_count: deleted.count,
      deleted_size: 0,
      dry_run: false,
      message: `Hard-deleted ${deleted.count} assets from ${orphanProjectIds.length} soft-deleted projects`,
    };
  }

  async config() {
    return {
      storage_type: process.env.STORAGE_TYPE ?? 'local',
      base_path: process.env.STORAGE_BASE_PATH ?? null,
      max_file_size: Number(process.env.STORAGE_MAX_FILE_SIZE) || MAX_FILE_SIZE,
      allowed_extensions: this.parseAllowedExtensions(),
    };
  }

  private parseAllowedExtensions(): string[] {
    const raw = process.env.STORAGE_ALLOWED_EXTENSIONS;
    if (!raw) return ALLOWED_EXTENSIONS;
    return raw
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0);
  }
}
