import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

/**
 * Prisma CRUD on the `user_api_keys` table. Pure data layer — masking,
 * decryption, and business validation live in the service.
 *
 * Schema mirror of the Python backend's `UserApiKeyDB` (see
 * `backend/src/models/entities.py:412`).
 */
@Injectable()
export class UserApiKeysRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: string) {
    return this.prisma.user_api_keys.findUnique({ where: { id } });
  }

  /** Active key for a user + provider. Used by the provider HTTP layer. */
  findActiveByUserAndProvider(userId: string, provider: string) {
    return this.prisma.user_api_keys.findFirst({
      where: { user_id: userId, provider, is_active: true },
      orderBy: { updated_at: 'desc' },
    });
  }

  listByUser(userId: string, includeInactive: boolean) {
    return this.prisma.user_api_keys.findMany({
      where: {
        user_id: userId,
        ...(includeInactive ? {} : { is_active: true }),
      },
      orderBy: { updated_at: 'desc' },
    });
  }

  async create(args: {
    id: string;
    userId: string;
    provider: string;
    encryptedKey: string;
    name?: string | null;
    extraConfig?: Prisma.InputJsonValue;
  }) {
    const now = Date.now() / 1000;
    return this.prisma.user_api_keys.create({
      data: {
        id: args.id,
        user_id: args.userId,
        provider: args.provider,
        encrypted_key: args.encryptedKey,
        name: args.name ?? null,
        is_active: true,
        created_at: now,
        updated_at: now,
        usage_count: 0,
        extra_config: args.extraConfig ?? Prisma.JsonNull,
      },
    });
  }

  async update(
    id: string,
    userId: string,
    patch: {
      encryptedKey?: string;
      name?: string | null;
      isActive?: boolean;
      extraConfig?: Prisma.InputJsonValue | typeof Prisma.JsonNull | null;
    },
  ) {
    const now = Date.now() / 1000;
    return this.prisma.user_api_keys.updateMany({
      where: { id, user_id: userId },
      data: {
        ...(patch.encryptedKey !== undefined
          ? { encrypted_key: patch.encryptedKey }
          : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.isActive !== undefined ? { is_active: patch.isActive } : {}),
        ...(patch.extraConfig !== undefined
          ? { extra_config: patch.extraConfig ?? Prisma.JsonNull }
          : {}),
        updated_at: now,
      },
    });
  }

  async delete(id: string, userId: string): Promise<number> {
    const r = await this.prisma.user_api_keys.deleteMany({
      where: { id, user_id: userId },
    });
    return r.count;
  }

  async adminList(args: {
    page: number;
    pageSize: number;
    userId?: string;
    provider?: string;
  }) {
    const where = {
      ...(args.userId ? { user_id: args.userId } : {}),
      ...(args.provider ? { provider: args.provider } : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.user_api_keys.count({ where }),
      this.prisma.user_api_keys.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip: (args.page - 1) * args.pageSize,
        take: args.pageSize,
        include: { users: { select: { username: true, email: true } } },
      }),
    ]);
    return { total, items };
  }

  async adminRevoke(id: string): Promise<number> {
    const r = await this.prisma.user_api_keys.updateMany({
      where: { id },
      data: { is_active: false, updated_at: Date.now() / 1000 },
    });
    return r.count;
  }

  /**
   * Touch the row to reflect that the key was used. Best-effort — failures
   * are logged by the caller; the request should not fail because the
   * usage counter didn't increment.
   */
  async markUsed(id: string): Promise<void> {
    const now = Date.now() / 1000;
    await this.prisma.user_api_keys.update({
      where: { id },
      data: { last_used_at: now, usage_count: { increment: 1 } },
    });
  }

  /** Admin usage = recent tasks for the user owning the key. */
  async findUserTasks(userId: string, limit: number) {
    return this.prisma.tasks.findMany({
      where: { user_id: userId },
      orderBy: { created_at: 'desc' },
      take: limit,
      select: { id: true, type: true, model: true, provider: true, created_at: true },
    });
  }
}
