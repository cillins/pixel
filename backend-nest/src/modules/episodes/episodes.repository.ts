import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class EpisodesRepository {
  private readonly prisma = new PrismaClient();

  async create(args: {
    projectId: string;
    title: string;
    order: number;
    desc?: string | null;
    content?: string | null;
    status?: string;
  }) {
    return this.prisma.episodes.create({
      data: {
        id: `ep-${crypto.randomUUID()}`,
        project_id: args.projectId,
        order_index: args.order,
        title: args.title,
        desc: args.desc ?? null,
        content: args.content ?? null,
        status: args.status ?? 'draft',
      },
    });
  }

  async findById(id: string) {
    return this.prisma.episodes.findFirst({
      where: { id, deleted_at: null },
    });
  }

  async findByIdInProject(episodeId: string, projectId: string) {
    return this.prisma.episodes.findFirst({
      where: { id: episodeId, project_id: projectId, deleted_at: null },
    });
  }

  async listForProject(projectId: string) {
    return this.prisma.episodes.findMany({
      where: { project_id: projectId, deleted_at: null },
      orderBy: { order_index: 'asc' },
    });
  }

  async update(id: string, data: Prisma.episodesUpdateInput) {
    return this.prisma.episodes.update({ where: { id }, data });
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.episodes.update({
      where: { id },
      data: { deleted_at: Date.now() / 1000 },
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
