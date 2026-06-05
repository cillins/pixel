import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Prisma CRUD on the `tasks` table. Lifecycle transitions are exposed as
 * discrete methods (markProcessing / markSuccess / markFailed / etc.) so
 * the service layer never has to write raw update payloads.
 */
@Injectable()
export class TasksRepository {
  private readonly prisma = new PrismaClient();

  async findById(id: string) {
    return this.prisma.tasks.findUnique({ where: { id } });
  }

  async create(args: {
    id: string;
    type: string;
    model: string;
    provider: string;
    params: Prisma.InputJsonValue;
    maxRetries: number;
    userId?: string | null;
    projectId?: string | null;
  }) {
    const now = Date.now() / 1000;
    return this.prisma.tasks.create({
      data: {
        id: args.id,
        type: args.type,
        status: 'pending',
        model: args.model,
        provider: args.provider,
        params: args.params,
        retry_count: 0,
        max_retries: args.maxRetries,
        user_id: args.userId ?? null,
        project_id: args.projectId ?? null,
        created_at: now,
        updated_at: now,
      },
    });
  }

  async markProcessing(id: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: { status: 'processing', started_at: now, updated_at: now },
    });
  }

  /**
   * Stamp the provider-side task id on the row after `submit()`. Best-effort
   * — the executor swallows errors here so a DB blip during submit doesn't
   * kill an otherwise-successful job.
   */
  async setProviderTaskId(id: string, providerTaskId: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: { provider_task_id: providerTaskId, updated_at: now },
    });
  }

  async markSuccess(id: string, result: Prisma.InputJsonValue): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: { status: 'success', result, completed_at: now, updated_at: now },
    });
  }

  async markFailed(id: string, error: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: { status: 'failed', error, completed_at: now, updated_at: now },
    });
  }

  async incrementRetry(id: string, error: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: {
        status: 'retrying',
        error,
        retry_count: { increment: 1 },
        updated_at: now,
      },
    });
  }

  async markCancelled(id: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.tasks.update({
      where: { id },
      data: { status: 'cancelled', completed_at: now, updated_at: now },
    });
  }

  /**
   * Aggregate counts grouped by status. Mirrors the surface of
   * Python's `UnifiedTaskManager.get_stats()`:
   *   - per-status totals (pending/processing/success/failed/cancelled/...)
   *   - by-type breakdown
   *   - by-status within each type
   *   - 24h-window counts for the dashboard
   *
   * Everything is `count()`-based — cheap on a single indexed scan.
   * For million-row tables we'd swap this for a `tasks_summary`
   * materialised view; for v1 this is fine.
   */
  async stats(userId?: string) {
    const userFilter = userId ? { user_id: userId } : {};

    const [byStatus, byType, total] = await Promise.all([
      this.prisma.tasks.groupBy({
        by: ['status'],
        where: userFilter,
        _count: { _all: true },
      }),
      this.prisma.tasks.groupBy({
        by: ['type'],
        where: userFilter,
        _count: { _all: true },
      }),
      this.prisma.tasks.count({ where: userFilter }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const row of byStatus) {
      statusCounts[row.status] = row._count._all;
    }

    const typeCounts: Record<string, number> = {};
    for (const row of byType) {
      typeCounts[row.type] = row._count._all;
    }

    // 24h window — `created_at` is stored as Unix seconds.
    const dayAgo = Math.floor(Date.now() / 1000) - 86_400;
    const last24h = await this.prisma.tasks.count({
      where: { ...userFilter, created_at: { gte: dayAgo } },
    });

    return {
      total,
      last_24h: last24h,
      by_status: statusCounts,
      by_type: typeCounts,
    };
  }

  async list(args: {
    page: number;
    pageSize: number;
    type?: string;
    status?: string;
    projectId?: string;
    userId?: string;
  }) {
    const where: Prisma.tasksWhereInput = {};
    if (args.type) where.type = args.type;
    if (args.status) where.status = args.status;
    if (args.projectId) where.project_id = args.projectId;
    if (args.userId) where.user_id = args.userId;
    const [items, total] = await Promise.all([
      this.prisma.tasks.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
      }),
      this.prisma.tasks.count({ where }),
    ]);
    return { items, total };
  }

  async disconnect(): Promise<void> {
    await this.prisma.$disconnect();
  }
}
