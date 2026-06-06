import { Injectable, Logger } from '@nestjs/common';

/**
 * Email service — currently a development stub.
 *
 * In production we'd wire this to an SMTP relay (SES, SendGrid, etc.)
 * matching `backend/src/services/email_service.py`. For v1 of the
 * Nest port we just log the message and the reset link. The dev / test
 * flow reads the link from the server log, and the forgot-password
 * endpoint can return the token directly when SMTP fails (mirroring
 * Python's `NODE_ENV != 'production'` branch).
 *
 * Shape of the return value matches Python's `email_service.send_password_reset`
 * so the caller can switch on `success` / `error` uniformly.
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async sendPasswordReset(args: {
    toEmail: string;
    username: string;
    resetToken: string;
    expiresInHours?: number;
  }): Promise<{ success: boolean; error?: string; message?: string }> {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:3000';
    const resetUrl = `${frontendUrl}/reset-password?token=${args.resetToken}`;
    // Logging the link is intentional — the dev forgot-password endpoint
    // also returns the token when the email send fails, and tests rely on
    // the log line for E2E verification.
    this.logger.log(
      `[DEV-EMAIL] password reset for ${args.toEmail} (user=${args.username}) — ${resetUrl}`,
    );
    return { success: true, message: 'Email logged to server output (dev stub)' };
  }
}
