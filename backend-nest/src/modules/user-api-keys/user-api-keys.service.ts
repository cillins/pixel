import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ApiKeyCipher } from '../../common/crypto/api-key-cipher';
import {
  AdminApiKeyListItem,
  AdminApiKeyUsageRecord,
  AdminApiKeyUsageResponse,
  ApiKeyResponse,
  ApiKeyVerifyResponse,
  CreateApiKeyDto,
  UpdateApiKeyDto,
} from './dto/user-api-keys.dto';
import { UserApiKeysRepository } from './user-api-keys.repository';

/**
 * BYOK service. Owns:
 *   - encryption / decryption of stored keys (via ApiKeyCipher)
 *   - masking raw keys into the public `maskedKey` view
 *   - validation of provider name + key shape (basic — the verify
 *     endpoint defers the real network probe to Phase 6.1)
 *   - per-user CRUD + per-provider resolution for the executor
 *   - admin list / revoke / usage
 */
@Injectable()
export class UserApiKeysService {
  private readonly logger = new Logger(UserApiKeysService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: UserApiKeysRepository,
    private readonly cipher: ApiKeyCipher,
  ) {}

  // ===========================================================================
  // User-facing CRUD
  // ===========================================================================

  async list(userId: string, includeInactive: boolean): Promise<ApiKeyResponse[]> {
    const rows = await this.repo.listByUser(userId, includeInactive);
    return rows.map((r) => this.toView(r));
  }

  async get(id: string, userId: string): Promise<ApiKeyResponse> {
    const row = await this.repo.findById(id);
    if (!row || row.user_id !== userId) {
      // 404 (not 403) so we don't leak the existence of other users' keys.
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    return this.toView(row);
  }

  async create(userId: string, dto: CreateApiKeyDto): Promise<ApiKeyResponse> {
    const id = `uak-${randomUUID()}`;
    const encrypted = this.cipher.encrypt(dto.apiKey);
    const row = await this.repo.create({
      id,
      userId,
      provider: dto.provider,
      encryptedKey: encrypted,
      name: dto.name,
      extraConfig: dto.extraConfig
        ? (dto.extraConfig as Prisma.InputJsonValue)
        : undefined,
    });
    return this.toView(row);
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateApiKeyDto,
  ): Promise<ApiKeyResponse> {
    const existing = await this.repo.findById(id);
    if (!existing || existing.user_id !== userId) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    const patch: Parameters<UserApiKeysRepository['update']>[2] = {};
    if (dto.apiKey !== undefined) patch.encryptedKey = this.cipher.encrypt(dto.apiKey);
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    if (dto.extraConfig !== undefined) {
      patch.extraConfig = dto.extraConfig
        ? (dto.extraConfig as Prisma.InputJsonValue)
        : Prisma.JsonNull;
    }
    const r = await this.repo.update(id, userId, patch);
    if (r.count === 0) {
      // Lost the race (deleted between findById and update).
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    const row = await this.repo.findById(id);
    if (!row) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    return this.toView(row);
  }

  async remove(id: string, userId: string): Promise<void> {
    const count = await this.repo.delete(id, userId);
    if (count === 0) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
  }

  async verify(id: string, userId: string): Promise<ApiKeyVerifyResponse> {
    const row = await this.repo.findById(id);
    if (!row || row.user_id !== userId) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    let plain: string;
    try {
      plain = this.cipher.decrypt(row.encrypted_key);
    } catch (err) {
      this.logger.warn(`verify decrypt failed for ${id}: ${(err as Error).message}`);
      return {
        valid: false,
        provider: row.provider,
        message: null,
        error: 'Failed to decrypt stored key',
      };
    }
    const shape = this.checkShape(row.provider, plain);
    if (!shape.ok) {
      return {
        valid: false,
        provider: row.provider,
        message: null,
        error: shape.reason ?? 'Key shape check failed',
      };
    }
    return {
      valid: true,
      provider: row.provider,
      message: 'Decryption + format OK (network probe not performed in v1)',
      error: null,
    };
  }

  // ===========================================================================
  // Provider integration (called by KlingHttp / DashScopeHttp)
  // ===========================================================================

  /**
   * Resolve the active API key for a user + provider. Returns `null` if
   * the user has no active key — the caller decides whether to fall back
   * to env or fail with NO_API_KEY.
   *
   * No usage tracking here — the HTTP layer may call `markUsed()` once
   * per submit if it wants to count.
   */
  async getDecryptedKey(userId: string, provider: string): Promise<string | null> {
    const row = await this.repo.findActiveByUserAndProvider(userId, provider);
    if (!row) return null;
    try {
      return this.cipher.decrypt(row.encrypted_key);
    } catch (err) {
      this.logger.error(
        `Failed to decrypt key ${row.id} for user ${userId}/${provider}: ${(err as Error).message}`,
      );
      return null;
    }
  }

  /** Increment usage counter. Best-effort — errors are logged not thrown. */
  async markUsed(id: string): Promise<void> {
    try {
      await this.repo.markUsed(id);
    } catch (err) {
      this.logger.warn(
        `markUsed failed for ${id}: ${(err as Error).message}`,
      );
    }
  }

  // ===========================================================================
  // Admin
  // ===========================================================================

  async adminList(args: {
    page: number;
    pageSize: number;
    userId?: string;
    provider?: string;
  }): Promise<{ total: number; items: AdminApiKeyListItem[] }> {
    const { total, items } = await this.repo.adminList(args);
    return {
      total,
      items: items.map((row) => ({
        id: row.id,
        userId: row.user_id,
        username: row.users?.username ?? 'Unknown',
        email: row.users?.email ?? '',
        provider: row.provider,
        name: row.name ?? `${row.provider} Key`,
        maskedKey: this.maskKey(row.encrypted_key),
        isActive: row.is_active,
        createdAt: row.created_at,
        lastUsedAt: row.last_used_at,
        usageCount: row.usage_count,
      })),
    };
  }

  async adminRevoke(id: string): Promise<void> {
    const count = await this.repo.adminRevoke(id);
    if (count === 0) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
  }

  async adminUsage(id: string): Promise<AdminApiKeyUsageResponse> {
    const row = await this.repo.findById(id);
    if (!row) {
      throw new NotFoundException({ code: '4040', message: 'API key not found' });
    }
    const tasks = await this.repo.findUserTasks(row.user_id, 50);
    const records: AdminApiKeyUsageRecord[] = tasks.map((t) => ({
      taskId: t.id,
      taskType: t.type,
      model: t.model,
      provider: t.provider ?? row.provider,
      creditsUsed: null,
      createdAt: new Date(t.created_at * 1000).toISOString(),
    }));
    return {
      keyId: id,
      usageCount: row.usage_count,
      records,
    };
  }

  // ===========================================================================
  // Internals
  // ===========================================================================

  private toView(row: {
    id: string;
    user_id: string;
    provider: string;
    name: string | null;
    encrypted_key: string;
    is_active: boolean;
    created_at: number;
    updated_at: number;
    last_used_at: number | null;
    usage_count: number;
    extra_config: unknown;
  }): ApiKeyResponse {
    return {
      id: row.id,
      userId: row.user_id,
      provider: row.provider,
      name: row.name,
      maskedKey: this.maskEncrypted(row.encrypted_key),
      isActive: row.is_active,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      lastUsedAt: row.last_used_at,
      usageCount: row.usage_count,
      extraConfig:
        row.extra_config && typeof row.extra_config === 'object'
          ? (row.extra_config as Record<string, unknown>)
          : null,
    };
  }

  /**
   * Mask the encrypted form for display. We can't recover the plaintext
   * prefix without decrypting, and the encrypted bytes are random per
   * encryption (IV + auth tag prepended). So the masked form is just
   * a truncated base64 of the first 8 ciphertext bytes.
   */
  private maskEncrypted(encrypted: string): string {
    return this.maskKey(encrypted);
  }

  private maskKey(s: string): string {
    if (!s) return '';
    // Truncate to 8 visible chars then '***'. Matches the Python backend's
    // `encrypted_key[:8] + "***"` style (see user_api_keys.py:230).
    return s.slice(0, 8) + '***';
  }

  /**
   * Cheap shape-only validation. Decrypts and checks the leading
   * characters. Phase 6.1 will add per-provider network probes.
   */
  private checkShape(
    provider: string,
    plain: string,
  ): { ok: true } | { ok: false; reason: string } {
    if (!plain) return { ok: false, reason: 'Empty key' };
    const p = plain.trim();
    switch (provider) {
      case 'dashscope':
      case 'kling':
      case 'openai':
      case 'moonshot':
        if (!p.startsWith('sk-')) {
          return { ok: false, reason: `${provider} keys should start with "sk-"` };
        }
        return { ok: true };
      case 'anthropic':
        if (!p.startsWith('sk-ant-')) {
          return { ok: false, reason: 'anthropic keys should start with "sk-ant-"' };
        }
        return { ok: true };
      case 'google':
        if (!p.startsWith('AIza') && !p.startsWith('ya29')) {
          return { ok: false, reason: 'google keys should start with "AIza" or "ya29"' };
        }
        return { ok: true };
      case 'midjourney':
        if (!p.startsWith('mj_')) {
          return { ok: false, reason: 'midjourney keys should start with "mj_"' };
        }
        return { ok: true };
      case 'minimax':
      case 'volcengine':
      case 'modelscope':
      case 'alibaba':
        // No public prefix convention — non-empty is enough.
        return { ok: true };
      default:
        return { ok: true };
    }
  }
}
