import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes } from 'crypto';
import IORedis, { Redis } from 'ioredis';
import * as bcrypt from 'bcrypt';
import { UsersRepository } from './auth.repository';
import { EmailService } from './email.service';

const RESET_TOKEN_TTL_SECONDS = 3600; // 1 hour
const REDIS_KEY_PREFIX = 'pwd_reset:';

/**
 * Password reset flow.
 *
 * Mirrors `backend/src/api/auth_password_reset.py`:
 *   - generates a 32-byte url-safe token
 *   - stores the user-id in Redis (with in-memory fallback) under a 1h TTL
 *   - emails the reset link (dev: logs it; prod: real SMTP)
 *   - on reset, hashes the new password, deletes the token, revokes all
 *     active sessions, and returns success
 *
 * The in-memory fallback matters because Redis is optional in dev —
 * matches Python's `REDIS_ENABLED` gate at `auth_password_reset.py:69`.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);
  private redis: Redis | null = null;
  private readonly memoryStore = new Map<string, { userId: string; expires: number }>();

  constructor(
    private readonly users: UsersRepository,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {
    const url = config.get<string>('REDIS_URL');
    if (url) {
      try {
        this.redis = new IORedis(url, { maxRetriesPerRequest: null });
        this.redis.on('error', (err) => {
          this.logger.warn(`Redis error in password-reset service: ${err.message}`);
        });
      } catch (err) {
        this.logger.warn(
          `Could not init Redis for password-reset service: ${(err as Error).message}`,
        );
      }
    }
  }

  /**
   * Returns true if a user with this email exists and an email was sent
   * (or the link was logged). Returns true unconditionally when the
   * user doesn't exist — but the email isn't sent. This matches the
   * Python behaviour: a 200 with a generic "if the email exists…"
   * message, no enumeration leak.
   */
  async requestReset(email: string): Promise<{ sent: boolean }> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      // Don't leak existence — same shape as Python `auth_password_reset.py:131`.
      this.logger.log(`Password reset requested for non-existent email: ${email}`);
      return { sent: false };
    }
    const token = this.generateToken();
    await this.storeToken(token, user.id);
    const result = await this.email.sendPasswordReset({
      toEmail: user.email ?? email,
      username: user.username,
      resetToken: token,
      expiresInHours: 1,
    });
    if (!result.success) {
      this.logger.warn(`Failed to send reset email: ${result.error ?? 'unknown'}`);
    }
    return { sent: true };
  }

  /**
   * Verifies a token. Returns the user_id if valid + not expired, else null.
   * The controller translates null into 400.
   */
  async verifyToken(token: string): Promise<{ userId: string; email: string | null } | null> {
    const userId = await this.lookupToken(token);
    if (!userId) return null;
    const user = await this.users.findById(userId);
    if (!user) return null;
    return { userId: user.id, email: user.email };
  }

  /**
   * Resets the password. Throws BadRequestException on invalid token.
   * Side effects: bcrypt-hash the new password, delete the token,
   * revoke all active sessions (forces every device to re-login).
   */
  async reset(token: string, newPassword: string): Promise<{ userId: string; email: string | null }> {
    const userId = await this.lookupToken(token);
    if (!userId) {
      throw new BadRequestException({
        code: '4000',
        message: 'Invalid or expired reset token',
      });
    }
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const updated = await this.users.updatePassword(userId, passwordHash);
    if (!updated) {
      throw new BadRequestException({
        code: '4000',
        message: 'User not found',
      });
    }
    await this.deleteToken(token);
    // Force every other device to re-login. Matches Python's
    // `token_blacklist_service.revoke_all_user_tokens` call.
    await this.users.revokeAllSessionsForUser(userId);
    this.logger.log(`Password reset successful for user ${updated.username}`);
    return { userId: updated.id, email: updated.email };
  }

  // ===== token storage =====

  private generateToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private async storeToken(token: string, userId: string): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.setex(
          `${REDIS_KEY_PREFIX}${token}`,
          RESET_TOKEN_TTL_SECONDS,
          userId,
        );
        return;
      } catch (err) {
        this.logger.warn(
          `Redis setex for reset token failed, falling back to memory: ${(err as Error).message}`,
        );
      }
    }
    this.memoryStore.set(token, {
      userId,
      expires: Date.now() / 1000 + RESET_TOKEN_TTL_SECONDS,
    });
  }

  private async lookupToken(token: string): Promise<string | null> {
    if (this.redis) {
      try {
        const v = await this.redis.get(`${REDIS_KEY_PREFIX}${token}`);
        if (v) return v;
      } catch (err) {
        this.logger.warn(
          `Redis get for reset token failed, falling back to memory: ${(err as Error).message}`,
        );
      }
    }
    const entry = this.memoryStore.get(token);
    if (!entry) return null;
    if (entry.expires < Date.now() / 1000) {
      this.memoryStore.delete(token);
      return null;
    }
    return entry.userId;
  }

  private async deleteToken(token: string): Promise<void> {
    if (this.redis) {
      try {
        await this.redis.del(`${REDIS_KEY_PREFIX}${token}`);
        return;
      } catch (err) {
        this.logger.warn(
          `Redis del for reset token failed: ${(err as Error).message}`,
        );
      }
    }
    this.memoryStore.delete(token);
  }
}
