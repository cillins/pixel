import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUsername(username: string) {
    return this.prisma.users.findUnique({ where: { username } });
  }

  async findByEmail(email: string) {
    return this.prisma.users.findUnique({ where: { email } });
  }

  async findById(id: string) {
    return this.prisma.users.findUnique({ where: { id } });
  }

  async create(args: {
    username: string;
    email?: string | null;
    passwordHash: string;
    isSuperuser?: boolean;
    roles?: string[];
    permissions?: string[];
  }) {
    const now = Date.now() / 1000;
    return this.prisma.users.create({
      data: {
        id: `user-${crypto.randomUUID()}`,
        username: args.username,
        email: args.email ?? null,
        password_hash: args.passwordHash,
        is_active: true,
        is_superuser: args.isSuperuser ?? false,
        roles: (args.roles ?? []) as Prisma.InputJsonValue,
        permissions: (args.permissions ?? []) as Prisma.InputJsonValue,
        created_at: now,
        updated_at: now,
      },
    });
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.prisma.users.update({
      where: { id },
      data: { last_login: Date.now() / 1000, updated_at: Date.now() / 1000 },
    });
  }

  async storeSession(args: {
    userId: string;
    sessionFamilyId: string;
    expiresAt: number;
  }) {
    const now = Date.now() / 1000;
    const id = `sess-${crypto.randomUUID()}`;
    await this.prisma.user_sessions.create({
      data: {
        id,
        user_id: args.userId,
        session_family_id: args.sessionFamilyId,
        refresh_token_hash: 'unused', // legacy field — kept for schema compat
        status: 'active',
        created_at: now,
        updated_at: now,
        expires_at: args.expiresAt,
      },
    });
    return { id, sessionFamilyId: args.sessionFamilyId };
  }

  async findSessionById(id: string) {
    return this.prisma.user_sessions.findUnique({ where: { id } });
  }

  async revokeSessionById(id: string): Promise<void> {
    await this.prisma.user_sessions
      .update({
        where: { id },
        data: { status: 'revoked', revoked_at: Date.now() / 1000 },
      })
      .catch(() => {
        // Already gone.
      });
  }

  /**
   * Revoke every active session for a user — used by the password-reset
   * flow to force re-login on all devices. Best-effort: an empty result
   * (no sessions) is a no-op.
   */
  async revokeAllSessionsForUser(userId: string): Promise<void> {
    await this.prisma.user_sessions
      .updateMany({
        where: { user_id: userId, status: 'active' },
        data: { status: 'revoked', revoked_at: Date.now() / 1000 },
      })
      .catch(() => {
        // ignore — same semantics as the per-id revoke
      });
  }

  async listSessionsByUser(userId: string, includeInactive = false) {
    return this.prisma.user_sessions.findMany({
      where: {
        user_id: userId,
        ...(includeInactive ? {} : { status: 'active' }),
      },
      orderBy: { updated_at: 'desc' },
    });
  }

  async findActiveSessionById(id: string) {
    return this.prisma.user_sessions.findFirst({
      where: { id, status: 'active' },
    });
  }

  async revokeSessionByIdWithReason(id: string, reason: string): Promise<void> {
    await this.prisma.user_sessions
      .update({
        where: { id },
        data: { status: 'revoked', revoked_at: Date.now() / 1000, revoked_reason: reason },
      })
      .catch(() => { /* already gone */ });
  }

  async revokeUserSession(userId: string, sessionId: string, reason: string): Promise<boolean> {
    const session = await this.prisma.user_sessions.findFirst({
      where: { id: sessionId, user_id: userId, status: 'active' },
    });
    if (!session) return false;
    await this.prisma.user_sessions.update({
      where: { id: sessionId },
      data: { status: 'revoked', revoked_at: Date.now() / 1000, revoked_reason: reason },
    });
    return true;
  }

  async touchSession(id: string): Promise<void> {
    await this.prisma.user_sessions.update({
      where: { id },
      data: { last_used_at: Date.now() / 1000 },
    }).catch(() => { /* ignore */ });
  }

  async updateAvatarUrl(userId: string, avatarUrl: string): Promise<void> {
    await this.prisma.users.update({
      where: { id: userId },
      data: { avatar_url: avatarUrl, updated_at: Date.now() / 1000 },
    });
  }

  /**
   * Find user by OAuth provider and ID
   */
  async findByOAuthId(provider: string, oauthId: string) {
    return this.prisma.users.findFirst({
      where: {
        oauth_provider: provider,
        oauth_id: oauthId,
      },
    });
  }

  /**
   * Link an OAuth provider to an existing user account
   */
  async linkOAuth(userId: string, provider: string, oauthId: string) {
    return this.prisma.users.update({
      where: { id: userId },
      data: {
        oauth_provider: provider,
        oauth_id: oauthId,
        updated_at: Date.now() / 1000,
      },
    });
  }

  /**
   * Create OAuth user (no password required)
   */
  async createOAuthUser(args: {
    username: string;
    email?: string | null;
    oauthProvider: string;
    oauthId: string;
    avatarUrl?: string | null;
    isSuperuser?: boolean;
    roles?: string[];
    permissions?: string[];
  }) {
    const now = Date.now() / 1000;
    return this.prisma.users.create({
      data: {
        id: `user-${crypto.randomUUID()}`,
        username: args.username,
        email: args.email ?? null,
        oauth_provider: args.oauthProvider,
        oauth_id: args.oauthId,
        avatar_url: args.avatarUrl ?? null,
        is_active: true,
        is_superuser: args.isSuperuser ?? false,
        roles: (args.roles ?? []) as Prisma.InputJsonValue,
        permissions: (args.permissions ?? []) as Prisma.InputJsonValue,
        created_at: now,
        updated_at: now,
      },
    });
  }

  /**
   * Bcrypt-hash the new password and stamp `updated_at`. Returns the
   * refreshed user row, or null if the id no longer exists.
   */
  async updatePassword(id: string, passwordHash: string) {
    try {
      return await this.prisma.users.update({
        where: { id },
        data: { password_hash: passwordHash, updated_at: Date.now() / 1000 },
      });
    } catch {
      return null;
    }
  }
}
