import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

@Injectable()
export class CanvasMetadataRepository {
  private readonly prisma = new PrismaClient();

  async create(args: {
    projectId: string;
    data: Omit<
      Prisma.canvas_metadataUncheckedCreateInput,
      | 'id'
      | 'project_id'
      | 'created_at'
      | 'updated_at'
      | 'access_count'
      | 'last_accessed_at'
    >;
  }) {
    const now = Date.now() / 1000;
    return this.prisma.canvas_metadata.create({
      data: {
        id: `canvas-${crypto.randomUUID()}`,
        project_id: args.projectId,
        created_at: now,
        updated_at: now,
        access_count: 0,
        last_accessed_at: null,
        ...args.data,
      },
    });
  }

  /**
   * Mirror of Python's `create_general_canvas` side-effect: every canvas
   * row needs a paired empty row in the `canvases` content table (see
   * `services/canvas_metadata_service.py:131-141`). Nest callers
   * previously skipped this — adding it back so the UI doesn't render
   * a canvas that 404s on its first save.
   */
  async createContentRow(args: { canvasId: string; projectId: string }) {
    const now = Date.now() / 1000;
    return this.prisma.canvases.create({
      data: {
        id: args.canvasId,
        project_id: args.projectId,
        nodes: [] as Prisma.InputJsonValue,
        connections: [] as Prisma.InputJsonValue,
        groups: [] as Prisma.InputJsonValue,
        history: [] as Prisma.InputJsonValue,
        history_index: -1,
        updated_at: now,
      },
    });
  }

  async findById(id: string, includeDeleted = false) {
    return this.prisma.canvas_metadata.findFirst({
      where: { id, ...(includeDeleted ? {} : { deleted_at: null }) },
    });
  }

  async listForProject(args: {
    projectId: string;
    canvasType?: string;
    includeDeleted?: boolean;
  }) {
    return this.prisma.canvas_metadata.findMany({
      where: {
        project_id: args.projectId,
        ...(args.canvasType ? { canvas_type: args.canvasType } : {}),
        ...(args.includeDeleted ? {} : { deleted_at: null }),
      },
      orderBy: [{ order_index: 'asc' }, { created_at: 'asc' }],
    });
  }

  async findByRelatedEntity(args: {
    canvasType: string;
    relatedEntityId: string;
  }) {
    return this.prisma.canvas_metadata.findFirst({
      where: {
        canvas_type: args.canvasType,
        related_entity_id: args.relatedEntityId,
        deleted_at: null,
      },
    });
  }

  /**
   * Lookup helpers for `get_or_create_*_canvas`. Both raw Prisma lookups
   * — the entities module/repository doesn't have a public findById yet,
   * and we only need 2 fields (project_id, name/shot) for canvas
   * bootstrap, so the wrapper would be overkill.
   */
  async findAssetById(id: string) {
    return this.prisma.assets.findFirst({
      where: { id, deleted_at: null },
      select: { id: true, project_id: true, name: true },
    });
  }

  async findStoryboardById(id: string) {
    return this.prisma.storyboards.findFirst({
      where: { id },
      select: { id: true, project_id: true, shot: true },
    });
  }

  async getMaxOrderIndex(projectId: string, canvasType: string): Promise<number> {
    const row = await this.prisma.canvas_metadata.findFirst({
      where: { project_id: projectId, canvas_type: canvasType, deleted_at: null },
      orderBy: { order_index: 'desc' },
      select: { order_index: true },
    });
    return row?.order_index ?? -1;
  }

  async update(id: string, data: Prisma.canvas_metadataUpdateInput) {
    const now = Date.now() / 1000;
    return this.prisma.canvas_metadata.update({
      where: { id },
      data: { ...data, updated_at: now },
    });
  }

  async incrementAccess(id: string) {
    const now = Date.now() / 1000;
    return this.prisma.canvas_metadata.update({
      where: { id },
      data: {
        access_count: { increment: 1 },
        last_accessed_at: now,
      },
    });
  }

  async softDelete(id: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.canvas_metadata.update({
      where: { id },
      data: { deleted_at: now, updated_at: now },
    });
  }

  /**
   * Mirror of Python's `delete_canvas(..., hard_delete=True)` at
   * `services/canvas_metadata_service.py:330-339` — drops the metadata
   * row AND the paired content row in the same transaction so we never
   * leave a dangling content row.
   */
  async hardDelete(id: string): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.canvases.deleteMany({ where: { id } }),
      this.prisma.canvas_metadata.delete({ where: { id } }),
    ]);
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
