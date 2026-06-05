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

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
