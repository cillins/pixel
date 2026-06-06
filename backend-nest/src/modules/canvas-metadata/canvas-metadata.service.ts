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

  private async assertProjectAccess(projectId: string) {
    // Python's `canvas_metadata.py` doesn't check user_id — it just
    // looks up the project. The Nest port was originally over-restrictive
    // (filtered by `user_id == claims.sub`), which broke admin / shared
    // links. We now match Python: any logged-in user can read or write
    // a project's canvas metadata as long as the project row exists.
    // The projects module's own ownership check is a separate concern.
    const p = await this.projects.findById(projectId);
    if (!p) {
      throw new NotFoundException({
        code: '4040',
        message: 'Project not found',
      });
    }
  }

  async listForProject(args: {
    projectId: string;
    canvasType?: string;
    includeDeleted?: boolean;
  }) {
    await this.assertProjectAccess(args.projectId);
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
    // Return the post-increment row so callers see the fresh value, not the
    // pre-read snapshot — Python's `update_access_stats` mutates the in-session
    // object and returns the same instance with the new value.
    return this.repo.incrementAccess(id);
  }

  /**
   * Mirror of Python's `get_or_create_asset_canvas` /
   * `get_or_create_storyboard_canvas` (services/canvas_metadata_service.py:89,
   * :166). The first GET on an asset or storyboard that doesn't have a
   * canvas yet materializes both the metadata row AND the empty content
   * row. Caller-friendly: 404s if the related entity itself is missing.
   */
  async getOrCreateByRelatedEntity(
    canvasType: 'asset' | 'storyboard',
    relatedEntityId: string,
  ) {
    const existing = await this.repo.findByRelatedEntity({
      canvasType,
      relatedEntityId,
    });
    if (existing) return existing;

    if (canvasType === 'asset') {
      const asset = await this.repo.findAssetById(relatedEntityId);
      if (!asset) {
        throw new NotFoundException({
          code: '4040',
          message: 'Asset not found',
        });
      }
      const created = await this.repo.create({
        projectId: asset.project_id,
        data: {
          canvas_type: 'asset',
          related_entity_type: 'asset',
          related_entity_id: asset.id,
          name: asset.name,
          description: null,
          order_index: 0,
          is_pinned: false,
          tags: [] as Prisma.InputJsonValue,
          node_count: 0,
        },
      });
      await this.repo.createContentRow({
        canvasId: created.id,
        projectId: asset.project_id,
      });
      return created;
    }

    // storyboard
    const sb = await this.repo.findStoryboardById(relatedEntityId);
    if (!sb) {
      throw new NotFoundException({
        code: '4040',
        message: 'Storyboard not found',
      });
    }
    const created = await this.repo.create({
      projectId: sb.project_id,
      data: {
        canvas_type: 'storyboard',
        related_entity_type: 'storyboard',
        related_entity_id: sb.id,
        name: sb.shot,
        description: null,
        order_index: 0,
        is_pinned: false,
        tags: [] as Prisma.InputJsonValue,
        node_count: 0,
      },
    });
    await this.repo.createContentRow({
      canvasId: created.id,
      projectId: sb.project_id,
    });
    return created;
  }

  async create(projectId: string, dto: CreateCanvasMetadataDto) {
    await this.assertProjectAccess(projectId);
    const canvasType = dto.canvas_type ?? 'general';
    // Python: `create_general_canvas` auto-assigns `max(order_index) + 1`
    // (services/canvas_metadata_service.py:241-249). For other types the
    // caller-supplied value wins — Python hard-codes 0 for asset /
    // storyboard canvases in `get_or_create_*_canvas`, so this matches
    // that semantics for non-general types too.
    const orderIndex =
      dto.order_index !== undefined && canvasType !== 'general'
        ? dto.order_index
        : (await this.repo.getMaxOrderIndex(projectId, 'general')) + 1;
    const created = await this.repo.create({
      projectId,
      data: {
        canvas_type: canvasType,
        related_entity_type: dto.related_entity_type ?? null,
        related_entity_id: dto.related_entity_id ?? null,
        name: dto.name,
        description: dto.description ?? null,
        order_index: orderIndex,
        is_pinned: dto.is_pinned ?? false,
        tags: (dto.tags ?? []) as Prisma.InputJsonValue,
        node_count: dto.node_count ?? 0,
      },
    });
    // Side effect: paired empty content row (matches Python).
    await this.repo.createContentRow({
      canvasId: created.id,
      projectId,
    });
    return created;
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

  async reorder(projectId: string, dto: ReorderCanvasDto) {
    await this.assertProjectAccess(projectId);
    // dto is a top-level list of `{id, order_index}` — Python's exact
    // wire shape (see `canvas_metadata.py:340`). Each item carries an
    // explicit order_index; the legacy SDK and curl recipes work
    // without change.
    await Promise.all(
      dto.map((o) =>
        this.repo.update(o.id, { order_index: o.order_index }),
      ),
    );
    return { updated: true };
  }

  async remove(id: string, hardDelete = false): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) {
      throw new NotFoundException({
        code: '4040',
        message: 'Canvas not found',
      });
    }
    if (hardDelete) {
      await this.repo.hardDelete(id);
    } else {
      await this.repo.softDelete(id);
    }
  }
}
