import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Typed wrapper around NestJS `ConfigService`.
 *
 * Every environment variable the application reads is exposed as a
 * getter here — giving us a single place to rename, validate, or add
 * defaults. Inject this instead of `ConfigService` directly so callers
 * never deal with string | undefined.
 *
 * Env vars are loaded by `ConfigModule.forRoot()` in `AppModule`.
 */
@Injectable()
export class AppConfig {
  constructor(private readonly cfg: ConfigService) {}

  // ===== Server =====
  get port(): number {
    return this.cfg.get<number>('PORT', 8001);
  }
  get nodeEnv(): string {
    return this.cfg.get<string>('NODE_ENV', 'development');
  }
  get isDev(): boolean {
    return this.nodeEnv === 'development';
  }

  // ===== Security =====
  get helmetEnabled(): boolean {
    return this.cfg.get<string>('HELMET_ENABLED', 'true') !== 'false';
  }
  get corsOrigins(): string[] {
    const raw = this.cfg.get<string>('CORS_ALLOWED_ORIGINS', 'http://localhost:3000');
    return raw.split(',').map((o) => o.trim());
  }

  // ===== Rate limiting =====
  get rateLimitTtl(): number {
    return this.cfg.get<number>('RATE_LIMIT_TTL', 60);
  }
  get rateLimitMax(): number {
    return this.cfg.get<number>('RATE_LIMIT_MAX', 100);
  }

  // ===== Auth / JWT =====
  get jwtSecret(): string {
    return this.cfg.get<string>('JWT_SECRET', 'dev-secret-change-me');
  }
  get frontendUrl(): string {
    return this.cfg.get<string>('FRONTEND_URL', 'http://localhost:3000');
  }

  // ===== Email / SMTP =====
  get smtpHost(): string {
    return this.cfg.get<string>('SMTP_HOST', '');
  }
  get smtpPort(): number {
    return this.cfg.get<number>('SMTP_PORT', 587);
  }
  get smtpUser(): string {
    return this.cfg.get<string>('SMTP_USER', '');
  }
  get smtpPassword(): string {
    return this.cfg.get<string>('SMTP_PASSWORD', '');
  }
  get smtpFrom(): string {
    return this.cfg.get<string>('SMTP_FROM', '') || this.smtpUser;
  }
  get smtpTls(): boolean {
    return this.cfg.get<string>('SMTP_TLS', 'true').toLowerCase() === 'true';
  }
  get emailEnabled(): boolean {
    return !!(this.smtpHost && this.smtpUser && this.smtpPassword);
  }

  // ===== Storage =====
  get storageType(): string {
    return (this.cfg.get<string>('STORAGE_TYPE', 'local')).toLowerCase();
  }
  get localStorageDir(): string {
    return this.cfg.get<string>('LOCAL_STORAGE_DIR', './uploads');
  }
  get localStorageUrlPrefix(): string {
    return this.cfg.get<string>('LOCAL_STORAGE_URL_PREFIX', '/files');
  }

  // ===== Redis =====
  get redisUrl(): string {
    return this.cfg.get<string>('REDIS_URL', 'redis://localhost:6379');
  }

  // ===== Crypto =====
  get userApiKeyEncKey(): string {
    return this.cfg.get<string>('USER_API_KEY_ENC_KEY', '');
  }

  // ===== Middleware =====
  get slowRequestThresholdMs(): number {
    return this.cfg.get<number>('SLOW_REQUEST_THRESHOLD_MS', 3000);
  }

  // ===== Observability =====
  get sentryDsn(): string | undefined {
    return this.cfg.get<string>('SENTRY_DSN');
  }

  // ===== Provider API keys =====
  get dashscopeApiKey(): string {
    return this.cfg.get<string>('DASHSCOPE_API_KEY', '');
  }
  get dashscopeRegion(): string {
    return this.cfg.get<string>('DASHSCOPE_REGION', 'cn-beijing');
  }
  get klingApiKey(): string {
    return this.cfg.get<string>('KLING_API_KEY', '');
  }
  get minimaxApiKey(): string {
    return this.cfg.get<string>('MINIMAX_API_KEY', '');
  }
  get minimaxGroupId(): string {
    return this.cfg.get<string>('MINIMAX_GROUP_ID', '');
  }
  get volcengineApiKey(): string {
    return this.cfg.get<string>('VOLCENGINE_API_KEY', '');
  }
  get openaiApiKey(): string {
    return this.cfg.get<string>('OPENAI_API_KEY', '');
  }
  get openaiBaseUrl(): string {
    return this.cfg.get<string>('OPENAI_BASE_URL', 'https://api.openai.com/v1');
  }
  get modelscopeApiKey(): string {
    return this.cfg.get<string>('MODELSCOPE_API_KEY', '');
  }
  get midjourneyApiKey(): string {
    return this.cfg.get<string>('MIDJOURNEY_API_KEY', '');
  }
  get youchuanAppId(): string {
    return this.cfg.get<string>('YOUCHUAN_APP_ID', '');
  }
  get youchuanSecretKey(): string {
    return this.cfg.get<string>('YOUCHUAN_SECRET_KEY', '');
  }
  get midjourneyProxyUrl(): string {
    return this.cfg.get<string>('MIDJOURNEY_PROXY_URL', '');
  }

  // ===== OSS =====
  get ossAccessKeyId(): string {
    return this.cfg.get<string>('ALIBABA_CLOUD_ACCESS_KEY_ID', '');
  }
  get ossAccessKeySecret(): string {
    return this.cfg.get<string>('ALIBABA_CLOUD_ACCESS_KEY_SECRET', '');
  }
  get ossBucket(): string {
    return this.cfg.get<string>('OSS_BUCKET', '');
  }
  get ossRegion(): string {
    return this.cfg.get<string>('OSS_REGION', '');
  }
  get ossEndpoint(): string {
    return this.cfg.get<string>('OSS_ENDPOINT', '');
  }
}
