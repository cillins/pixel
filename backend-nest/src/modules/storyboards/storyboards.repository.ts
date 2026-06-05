import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class StoryboardsRepository {
  private readonly prisma = new PrismaClient();

  async create(args: {
    projectId: string;
    episodeId: string;
    data: Omit<
      Prisma.storyboardsUncheckedCreateInput,
      'id' | 'project_id' | 'episode_id'
    >;
  }) {
    return this.prisma.storyboards.create({
      data: {
        id: `sb-${crypto.randomUUID()}`,
        project_id: args.projectId,
        episode_id: args.episodeId,
        ...args.data,
      },
    });
  }

  async findById(id: string) {
    return this.prisma.storyboards.findFirst({
      where: { id, deleted_at: null },
    });
  }

  async findByIdInProject(sbId: string, projectId: string) {
    return this.prisma.storyboards.findFirst({
      where: { id: sbId, project_id: projectId, deleted_at: null },
    });
  }

  async listForProject(projectId: string) {
    return this.prisma.storyboards.findMany({
      where: { project_id: projectId, deleted_at: null },
      orderBy: [{ episode_id: 'asc' }, { order_index: 'asc' }],
    });
  }

  async listForEpisode(episodeId: string) {
    return this.prisma.storyboards.findMany({
      where: { episode_id: episodeId, deleted_at: null },
      orderBy: { order_index: 'asc' },
    });
  }

  async update(id: string, data: Prisma.storyboardsUpdateInput) {
    return this.prisma.storyboards.update({ where: { id }, data });
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.storyboards.update({
      where: { id },
      data: { deleted_at: Date.now() / 1000 },
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
