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
