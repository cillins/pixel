import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ProjectsRepository } from '../projects/projects.repository';
import { CanvasMetadataRepository } from './canvas-metadata.repository';
import {
  CreateCanvasMetadataDto,
  ReorderCanvasDto,
  UpdateCanvasMetadataDto,
} from './dto/canvas-metadata.dto';

@Injectable()
export class CanvasMetadataService {
  constructor(
    private readonly repo: CanvasMetadataRepository,
    private readonly projects: ProjectsRepository,
  ) {}

  private async assertProjectAccess(projectId: string, userId?: string | null) {
    const p = await this.projects.findById(projectId, userId);
    if (!p) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found or access denied',
      });
    }
  }

  async listForProject(args: {
    projectId: string;
    canvasType?: string;
    includeDeleted?: boolean;
    userId?: string | null;
  }) {
    await this.assertProjectAccess(args.projectId, args.userId);
    return this.repo.listForProject({
      projectId: args.projectId,
      canvasType: args.canvasType,
      includeDeleted: args.includeDeleted,
    });
  }

  async getById(id: string) {
    const c = await this.repo.findById(id);
    if (!c) {
      throw new NotFoundException({
        code: '4040',
        message: 'Canvas not found',
      });
    }
    // Side effect: bump access stats (mirrors Python service.update_access_stats)
    await this.repo.incrementAccess(id);
    return c;
  }

  async getByRelatedEntity(canvasType: string, relatedEntityId: string) {
    const c = await this.repo.findByRelatedEntity({
      canvasType,
      relatedEntityId,
    });
    if (!c) {
      throw new NotFoundException({
        code: '4040',
        message: 'Canvas not found for entity',
      });
    }
    return c;
  }

  async create(
    projectId: string,
    dto: CreateCanvasMetadataDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    return this.repo.create({
      projectId,
      data: {
        canvas_type: dto.canvas_type ?? 'general',
        related_entity_type: dto.related_entity_type ?? null,
        related_entity_id: dto.related_entity_id ?? null,
        name: dto.name,
        description: dto.description ?? null,
        order_index: dto.order_index ?? 0,
        is_pinned: dto.is_pinned ?? false,
        tags: (dto.tags ?? []) as Prisma.InputJsonValue,
        node_count: dto.node_count ?? 0,
      },
    });
  }

  async update(id: string, dto: UpdateCanvasMetadataDto) {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Canvas not found',
      });
    }
    const data: Prisma.canvas_metadataUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.order_index !== undefined) data.order_index = dto.order_index;
    if (dto.is_pinned !== undefined) data.is_pinned = dto.is_pinned;
    if (dto.tags !== undefined) data.tags = dto.tags as Prisma.InputJsonValue;
    if (dto.node_count !== undefined) data.node_count = dto.node_count;
    return this.repo.update(id, data);
  }

  async reorder(
    projectId: string,
    dto: ReorderCanvasDto,
    userId?: string | null,
  ) {
    await this.assertProjectAccess(projectId, userId);
    // Apply order_index = position in the array
    await Promise.all(
      dto.ordered_ids.map((id, idx) =>
        this.repo.update(id, { order_index: idx }),
      ),
    );
    return { reordered: dto.ordered_ids.length };
  }

  async remove(id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Canvas not found',
      });
    }
    await this.repo.softDelete(id);
  }
}
