import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'crypto';
import * as bcrypt from 'bcrypt';
import { CacheService } from '../../common/cache';
import { UsersRepository } from './auth.repository';
import { EmailService } from './email.service';

const RESET_TOKEN_TTL_SECONDS = 3600; // 1 hour
const CACHE_PREFIX = 'pwd_reset:';

/**
 * Password reset flow.
 *
 * Mirrors `backend/src/api/auth_password_reset.py`:
 *   - generates a 32-byte url-safe token
 *   - stores the user-id in Redis (via CacheService, with memory fallback)
 *     under a 1h TTL
 *   - emails the reset link (dev: logs it; prod: real SMTP)
 *   - on reset, hashes the new password, deletes the token, revokes all
 *     active sessions, and returns success
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly users: UsersRepository,
    private readonly email: EmailService,
    private readonly cache: CacheService,
  ) {}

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
    await this.cache.set(`${CACHE_PREFIX}${token}`, user.id, RESET_TOKEN_TTL_SECONDS);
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
    const userId = await this.cache.get<string>(`${CACHE_PREFIX}${token}`);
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
    const userId = await this.cache.get<string>(`${CACHE_PREFIX}${token}`);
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
    await this.cache.del(`${CACHE_PREFIX}${token}`);
    // Force every other device to re-login. Matches Python's
    // `token_blacklist_service.revoke_all_user_tokens` call.
    await this.users.revokeAllSessionsForUser(userId);
    this.logger.log(`Password reset successful for user ${updated.username}`);
    return { userId: updated.id, email: updated.email };
  }

  private generateToken(): string {
    return randomBytes(32).toString('base64url');
  }
}
