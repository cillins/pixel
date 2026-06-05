import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Projects repository — direct Prisma data access.
 *
 * Mirrors backend/src/repositories/project_repository.py but with the
 * lighter Prisma fluent API instead of SQLModel session management.
 *
 * The Prisma client is shared via dependency injection from
 * PrismaService (created separately to allow module-level override of
 * DATABASE_URL during tests). For now we instantiate inline to keep
 * the bootstrap small; this can be promoted to its own provider in
 * Phase 3 when a second consumer appears.
 */
@Injectable()
export class ProjectsRepository {
  private readonly prisma = new PrismaClient();

  // Re-export the underlying client so callers that need broader access
  // (e.g. analytics dashboards) don't have to instantiate a second one.
  get db(): PrismaClient {
    return this.prisma;
  }

  async create(args: {
    name: string;
    description?: string | null;
    type: string;
    userId?: string | null;
    chapters?: Prisma.InputJsonValue;
    styleParams?: Prisma.InputJsonValue;
  }) {
    const now = Date.now() / 1000;
    return this.prisma.projects.create({
      data: {
        id: `proj-${crypto.randomUUID()}`,
        name: args.name,
        description: args.description ?? null,
        type: args.type,
        status: 'draft',
        created_at: now,
        updated_at: now,
        user_id: args.userId ?? null,
        chapters: args.chapters ?? Prisma.JsonNull,
        style_params: args.styleParams ?? Prisma.JsonNull,
      },
    });
  }

  async findById(id: string, userId?: string | null) {
    return this.prisma.projects.findFirst({
      where: { id, deleted_at: null, ...(userId ? { user_id: userId } : {}) },
    });
  }

  async list(args: {
    userId?: string | null;
    skip: number;
    take: number;
    status?: string;
    sort?: { field: string; direction: 'asc' | 'desc' };
  }) {
    const orderBy: Prisma.projectsOrderByWithRelationInput = args.sort
      ? { [args.sort.field]: args.sort.direction }
      : { updated_at: 'desc' };
    return this.prisma.projects.findMany({
      where: {
        deleted_at: null,
        ...(args.userId ? { user_id: args.userId } : {}),
        ...(args.status ? { status: args.status } : {}),
      },
      orderBy,
      skip: args.skip,
      take: args.take,
    });
  }

  async count(args: { userId?: string | null; status?: string }): Promise<number> {
    return this.prisma.projects.count({
      where: {
        deleted_at: null,
        ...(args.userId ? { user_id: args.userId } : {}),
        ...(args.status ? { status: args.status } : {}),
      },
    });
  }

  async update(id: string, data: Prisma.projectsUpdateInput) {
    return this.prisma.projects.update({
      where: { id },
      data: { ...data, updated_at: Date.now() / 1000 },
    });
  }

  async softDelete(id: string): Promise<void> {
    await this.prisma.projects.update({
      where: { id },
      data: { deleted_at: Date.now() / 1000 },
    });
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
