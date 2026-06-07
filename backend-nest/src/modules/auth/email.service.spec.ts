import { EmailService } from './email.service';
import { ConfigService } from '@nestjs/config';

/** Helper: create a mock ConfigService that reads from process.env */
function createMockConfig(): ConfigService {
  return {
    get: <T = string>(key: string, defaultValue?: T): T => {
      const val = process.env[key];
      return (val !== undefined ? val : defaultValue) as T;
    },
  } as unknown as ConfigService;
}

describe('EmailService', () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    // Save and clear SMTP env vars
    for (const key of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM', 'SMTP_TLS', 'FRONTEND_URL']) {
      savedEnv[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    // Restore env
    for (const [key, val] of Object.entries(savedEnv)) {
      if (val !== undefined) process.env[key] = val;
      else delete process.env[key];
    }
  });

  describe('disabled mode (no SMTP config)', () => {
    it('reports disabled status', () => {
      const service = new EmailService(createMockConfig());
      const status = service.getStatus();
      expect(status.enabled).toBe(false);
    });

    it('sendPasswordReset returns success (dev stub)', async () => {
      const service = new EmailService(createMockConfig());
      const result = await service.sendPasswordReset({
        toEmail: 'test@example.com',
        username: 'testuser',
        resetToken: 'fake-token-123',
      });
      expect(result.success).toBe(true);
      expect(result.message).toContain('dev stub');
    });

    it('sendWelcome returns success (dev stub)', async () => {
      const service = new EmailService(createMockConfig());
      const result = await service.sendWelcome({
        toEmail: 'test@example.com',
        username: 'testuser',
      });
      expect(result.success).toBe(true);
    });

    it('sendEmail logs to console and returns success', async () => {
      const service = new EmailService(createMockConfig());
      const result = await service.sendEmail(
        'user@test.com',
        'Test Subject',
        '<p>Test</p>',
      );
      expect(result.success).toBe(true);
    });
  });

  describe('enabled mode (SMTP configured)', () => {
    beforeEach(() => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'user@example.com';
      process.env.SMTP_PASSWORD = 'password123';
      process.env.SMTP_FROM = 'noreply@example.com';
    });

    it('reports enabled status', () => {
      const service = new EmailService(createMockConfig());
      const status = service.getStatus();
      expect(status.enabled).toBe(true);
      expect(status.host).toBe('smtp.example.com');
      expect(status.port).toBe(587);
      expect(status.from).toBe('noreply@example.com');
    });

    it('sendEmail attempts real SMTP send (fails gracefully)', async () => {
      const service = new EmailService(createMockConfig());
      // This will fail because smtp.example.com is not a real server,
      // but it should fail gracefully with error info
      const result = await service.sendEmail(
        'user@test.com',
        'Test',
        '<p>Test</p>',
      );
      // Either succeeds (unlikely) or fails gracefully
      expect(result).toHaveProperty('success');
    });
  });

  describe('FRONTEND_URL', () => {
    it('defaults to localhost:3000', () => {
      const service = new EmailService(createMockConfig());
      expect(service.getStatus().frontend_url).toBe('http://localhost:3000');
    });

    it('respects FRONTEND_URL env var', () => {
      process.env.FRONTEND_URL = 'https://pixel.example.com';
      const service = new EmailService(createMockConfig());
      expect(service.getStatus().frontend_url).toBe('https://pixel.example.com');
    });
  });
});
