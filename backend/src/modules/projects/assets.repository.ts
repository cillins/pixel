/**
 * Assets repository — Prisma CRUD for the `assets` table.
 * Soft-delete pattern: sets `deleted_at` timestamp, queries filter it out.
 */
import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface AssetRow {
  id: string;
  project_id: string;
  type: string;
  name: string;
  desc: string;
  tags: Prisma.JsonValue | null;
  image_url: string | null;
  image_urls: Prisma.JsonValue | null;
  video_urls: Prisma.JsonValue | null;
  image_prompt: string | null;
  extra_data: Prisma.JsonValue | null;
  generations: Prisma.JsonValue | null;
  deleted_at: number | null;
}

@Injectable()
export class AssetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(args: {
    projectId: string;
    assetType?: string;
    searchQuery?: string;
    limit: number;
    offset: number;
  }): Promise<AssetRow[]> {
    const where: Prisma.assetsWhereInput = {
      project_id: args.projectId,
      deleted_at: null,
      ...(args.assetType ? { type: args.assetType } : {}),
      ...(args.searchQuery
        ? {
            OR: [
              { name: { contains: args.searchQuery, mode: 'insensitive' } },
              { desc: { contains: args.searchQuery, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.assets.findMany({
      where,
      orderBy: { id: 'asc' },
      skip: args.offset,
      take: args.limit,
    }) as Promise<AssetRow[]>;
  }

  async count(args: {
    projectId: string;
    assetType?: string;
    searchQuery?: string;
  }): Promise<number> {
    const where: Prisma.assetsWhereInput = {
      project_id: args.projectId,
      deleted_at: null,
      ...(args.assetType ? { type: args.assetType } : {}),
      ...(args.searchQuery
        ? {
            OR: [
              { name: { contains: args.searchQuery, mode: 'insensitive' } },
              { desc: { contains: args.searchQuery, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    return this.prisma.assets.count({ where });
  }

  async findById(id: string, projectId: string): Promise<AssetRow | null> {
    return this.prisma.assets.findFirst({
      where: { id, project_id: projectId, deleted_at: null },
    }) as Promise<AssetRow | null>;
  }

  async findByNameAndType(projectId: string, name: string, type: string): Promise<AssetRow | null> {
    return this.prisma.assets.findFirst({
      where: { project_id: projectId, name, type, deleted_at: null },
    }) as Promise<AssetRow | null>;
  }

  async create(data: {
    id: string;
    projectId: string;
    type: string;
    name: string;
    desc: string;
    tags?: Prisma.InputJsonValue;
    imageUrl?: string | null;
    imageUrls?: Prisma.InputJsonValue;
    videoUrls?: Prisma.InputJsonValue;
    imagePrompt?: string | null;
    extraData?: Prisma.InputJsonValue;
    generations?: Prisma.InputJsonValue;
  }): Promise<AssetRow> {
    return this.prisma.assets.create({
      data: {
        id: data.id,
        project_id: data.projectId,
        type: data.type,
        name: data.name,
        desc: data.desc,
        tags: data.tags ?? Prisma.JsonNull,
        image_url: data.imageUrl ?? null,
        image_urls: data.imageUrls ?? Prisma.JsonNull,
        video_urls: data.videoUrls ?? Prisma.JsonNull,
        image_prompt: data.imagePrompt ?? null,
        extra_data: data.extraData ?? Prisma.JsonNull,
        generations: data.generations ?? Prisma.JsonNull,
      },
    }) as Promise<AssetRow>;
  }

  async update(id: string, data: Prisma.assetsUpdateInput): Promise<AssetRow> {
    return this.prisma.assets.update({
      where: { id },
      data,
    }) as Promise<AssetRow>;
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.assets.update({
      where: { id },
      data: { deleted_at: Date.now() / 1000 },
    });
  }

  /** Get all storyboards for a project (used by deduplicate to update refs). */
  async getProjectStoryboards(projectId: string) {
    return this.prisma.storyboards.findMany({
      where: { project_id: projectId, deleted_at: null },
    });
  }

  /** Update a storyboard's references (for deduplicate ID remapping). */
  async updateStoryboard(id: string, data: Prisma.storyboardsUpdateInput) {
    return this.prisma.storyboards.update({ where: { id }, data });
  }
}
