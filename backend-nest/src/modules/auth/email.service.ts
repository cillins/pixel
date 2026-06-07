/**
 * Email service — ports Python `email_service.py` (296 lines).
 *
 * When SMTP env vars are configured, sends real emails via nodemailer.
 * When not configured, falls back to logging (dev stub behaviour) so
 * the dev / test flow can read the reset link from the server log.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

// ── HTML templates (ported from Python) ────────────────────────

const PASSWORD_RESET_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
  .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
  .button { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
  .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; }
</style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>🔐 密码重置</h1></div>
    <div class="content">
      <p>您好 {{username}}，</p>
      <p>我们收到了您的密码重置请求。请点击下方按钮重置密码：</p>
      <div style="text-align: center;"><a href="{{reset_url}}" class="button">重置密码</a></div>
      <p>或者复制以下链接到浏览器：</p>
      <p style="word-break: break-all; color: #667eea;">{{reset_url}}</p>
      <p>此链接将在 <strong>{{expires_in}} 小时</strong> 后失效。</p>
      <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
      <p style="color: #666; font-size: 14px;">如果您没有请求重置密码，请忽略此邮件。您的账户安全不会受到影响。</p>
    </div>
    <div class="footer"><p>Pixel AI 视频创作平台</p><p>此邮件由系统自动发送，请勿回复</p></div>
  </div>
</body>
</html>`;

const WELCOME_HTML = `<!DOCTYPE html>
<html>
<head><meta charset="UTF-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
  .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 8px 8px; }
  .button { display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
  .footer { text-align: center; color: #999; font-size: 12px; margin-top: 20px; }
</style>
</head>
<body>
  <div class="container">
    <div class="header"><h1>🎉 欢迎加入 Pixel</h1></div>
    <div class="content">
      <p>您好 {{username}}，</p>
      <p>欢迎加入 Pixel AI 视频创作平台！您的账户已成功创建。</p>
      <div style="text-align: center;"><a href="{{login_url}}" class="button">开始使用</a></div>
      <p>开始创作您的第一个 AI 视频吧！</p>
    </div>
    <div class="footer"><p>Pixel AI 视频创作平台</p></div>
  </div>
</body>
</html>`;

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly enabled: boolean;
  private transporter: nodemailer.Transporter | null = null;

  private readonly smtpHost: string;
  private readonly smtpPort: number;
  private readonly smtpUser: string;
  private readonly smtpPassword: string;
  private readonly smtpFrom: string;
  private readonly smtpTls: boolean;
  private readonly frontendUrl: string;

  constructor(private readonly config: ConfigService) {
    this.smtpHost = config.get<string>('SMTP_HOST', '');
    this.smtpPort = parseInt(config.get<string>('SMTP_PORT', '587'), 10);
    this.smtpUser = config.get<string>('SMTP_USER', '');
    this.smtpPassword = config.get<string>('SMTP_PASSWORD', '');
    this.smtpFrom = config.get<string>('SMTP_FROM', '') || this.smtpUser;
    this.smtpTls = (config.get<string>('SMTP_TLS', 'true')).toLowerCase() === 'true';
    this.frontendUrl = config.get<string>('FRONTEND_URL', 'http://localhost:3000');

    this.enabled = !!(this.smtpHost && this.smtpUser && this.smtpPassword);

    if (this.enabled) {
      this.transporter = nodemailer.createTransport({
        host: this.smtpHost,
        port: this.smtpPort,
        secure: this.smtpPort === 465,
        requireTLS: this.smtpTls && this.smtpPort !== 465,
        auth: { user: this.smtpUser, pass: this.smtpPassword },
      });
      this.logger.log(`Email service enabled (SMTP ${this.smtpHost}:${this.smtpPort})`);
    } else {
      this.logger.warn(
        'Email service is disabled. Set SMTP_HOST, SMTP_USER, SMTP_PASSWORD to enable.',
      );
    }
  }

  // ── Public API ──────────────────────────────────────────────

  async sendPasswordReset(args: {
    toEmail: string;
    username: string;
    resetToken: string;
    expiresInHours?: number;
  }): Promise<{ success: boolean; error?: string; message?: string }> {
    const expiresIn = args.expiresInHours ?? 1;
    const resetUrl = `${this.frontendUrl}/reset-password?token=${args.resetToken}`;

    const html = PASSWORD_RESET_HTML
      .replace(/\{\{username\}\}/g, args.username)
      .replace(/\{\{reset_url\}\}/g, resetUrl)
      .replace(/\{\{reset_token\}\}/g, args.resetToken)
      .replace(/\{\{expires_in\}\}/g, String(expiresIn))
      .replace(/\{\{frontend_url\}\}/g, this.frontendUrl);

    const text =
      `您好 ${args.username}，\n\n` +
      `我们收到了您的密码重置请求。请访问以下链接重置密码：\n\n${resetUrl}\n\n` +
      `此链接将在 ${expiresIn} 小时后失效。\n\n` +
      `如果您没有请求重置密码，请忽略此邮件。\n\nPixel AI 视频创作平台`;

    return this.sendEmail(args.toEmail, 'Pixel - 密码重置', html, text);
  }

  async sendWelcome(args: {
    toEmail: string;
    username: string;
  }): Promise<{ success: boolean; error?: string; message?: string }> {
    const loginUrl = `${this.frontendUrl}/login`;

    const html = WELCOME_HTML
      .replace(/\{\{username\}\}/g, args.username)
      .replace(/\{\{login_url\}\}/g, loginUrl)
      .replace(/\{\{frontend_url\}\}/g, this.frontendUrl);

    const text =
      `您好 ${args.username}，\n\n` +
      `欢迎加入 Pixel AI 视频创作平台！您的账户已成功创建。\n\n` +
      `点击以下链接开始使用：\n${loginUrl}\n\n` +
      `开始创作您的第一个 AI 视频吧！\n\nPixel AI 视频创作平台`;

    return this.sendEmail(args.toEmail, '欢迎加入 Pixel', html, text);
  }

  /**
   * Generic email sender. Falls back to dev log when SMTP is not configured.
   */
  async sendEmail(
    toEmail: string,
    subject: string,
    htmlContent: string,
    textContent?: string,
  ): Promise<{ success: boolean; error?: string; message?: string }> {
    if (!this.enabled || !this.transporter) {
      // Dev stub — log the email (preserves the original behaviour)
      this.logger.log(
        `[DEV-EMAIL] to=${toEmail} subject="${subject}" — content logged for development`,
      );
      return { success: true, message: 'Email logged to server output (dev stub)' };
    }

    try {
      await this.transporter.sendMail({
        from: this.smtpFrom,
        to: toEmail,
        subject,
        text: textContent,
        html: htmlContent,
      });
      this.logger.log(`Email sent to ${toEmail}: ${subject}`);
      return { success: true, message: 'Email sent' };
    } catch (err) {
      const msg = (err as Error).message;
      this.logger.error(`Failed to send email to ${toEmail}: ${msg}`);
      return { success: false, error: msg, message: '邮件发送失败' };
    }
  }

  /** Return the current service status (mirrors Python's `get_status`). */
  getStatus() {
    return {
      enabled: this.enabled,
      host: this.smtpHost,
      port: this.smtpPort,
      user: this.smtpUser,
      from: this.smtpFrom,
      tls: this.smtpTls,
      frontend_url: this.frontendUrl,
    };
  }
}
