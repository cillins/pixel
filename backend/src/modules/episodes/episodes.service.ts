import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProjectsRepository } from '../projects/projects.repository';
import { EpisodesRepository } from './episodes.repository';
import {
  CreateEpisodeDto,
  UpdateEpisodeDto,
} from './dto/episode.dto';

@Injectable()
export class EpisodesService {
  constructor(
    private readonly episodes: EpisodesRepository,
    private readonly projects: ProjectsRepository,
  ) {}

  private async assertProjectAccess(projectId: string, userId?: string | null) {
    const project = await this.projects.findById(projectId, userId);
    if (!project) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
    return project;
  }

  async create(
    projectId: string,
    dto: CreateEpisodeDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    return this.episodes.create({
      projectId,
      title: dto.title,
      order: dto.order ?? 0,
      desc: dto.desc,
      content: dto.content,
      status: dto.status,
    });
  }

  async list(projectId: string, userId?: string | null) {
    await this.assertProjectAccess(projectId, userId);
    return this.episodes.listForProject(projectId);
  }

  async update(
    projectId: string,
    episodeId: string,
    dto: UpdateEpisodeDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    const existing = await this.episodes.findByIdInProject(episodeId, projectId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Episode not found',
      });
    }
    const data: Prisma.episodesUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.order !== undefined) data.order_index = dto.order;
    if (dto.desc !== undefined) data.desc = dto.desc;
    if (dto.content !== undefined) data.content = dto.content;
    if (dto.status !== undefined) data.status = dto.status;
    return this.episodes.update(episodeId, data);
  }

  async remove(
    projectId: string,
    episodeId: string,
    userId?: string | null,
  ): Promise<void> {
    await this.assertProjectAccess(projectId, userId);
    const existing = await this.episodes.findByIdInProject(episodeId, projectId);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Episode not found',
      });
    }
    await this.episodes.softDelete(episodeId);
  }
}
