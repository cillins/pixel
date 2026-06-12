import { BadRequestException } from '@nestjs/common';
import { PasswordResetService } from './password-reset.service';
import { UsersRepository } from './auth.repository';
import { EmailService } from './email.service';
import { CacheService } from '../../common/cache';

// Mock bcrypt
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-new-password'),
}));

// Mock dependencies
function createMockUsersRepo(): jest.Mocked<UsersRepository> {
  return {
    findByEmail: jest.fn().mockResolvedValue(null),
    findById: jest.fn().mockResolvedValue(null),
    updatePassword: jest.fn().mockResolvedValue(null),
    revokeAllSessionsForUser: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<UsersRepository>;
}

function createMockEmailService(): jest.Mocked<EmailService> {
  return {
    sendPasswordReset: jest.fn().mockResolvedValue({ success: true }),
    sendWelcomeEmail: jest.fn().mockResolvedValue({ success: true }),
  } as unknown as jest.Mocked<EmailService>;
}

function createMockCacheService(): jest.Mocked<CacheService> {
  return {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue(undefined),
    del: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<CacheService>;
}

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let usersRepo: jest.Mocked<UsersRepository>;
  let emailService: jest.Mocked<EmailService>;
  let cacheService: jest.Mocked<CacheService>;

  beforeEach(() => {
    usersRepo = createMockUsersRepo();
    emailService = createMockEmailService();
    cacheService = createMockCacheService();
    service = new PasswordResetService(usersRepo, emailService, cacheService);
    jest.clearAllMocks();
  });

  describe('requestReset', () => {
    it('sends reset email for existing user', async () => {
      usersRepo.findByEmail.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
      } as any);

      const result = await service.requestReset('test@example.com');

      expect(result.sent).toBe(true);
      expect(cacheService.set).toHaveBeenCalledWith(
        expect.stringContaining('pwd_reset:'),
        'user-1',
        3600,
      );
      expect(emailService.sendPasswordReset).toHaveBeenCalledWith(
        expect.objectContaining({
          toEmail: 'test@example.com',
          username: 'testuser',
        }),
      );
    });

    it('returns sent=false for non-existent email', async () => {
      usersRepo.findByEmail.mockResolvedValue(null);

      const result = await service.requestReset('nonexistent@example.com');

      expect(result.sent).toBe(false);
      expect(emailService.sendPasswordReset).not.toHaveBeenCalled();
    });

    it('returns sent=true even if email sending fails', async () => {
      usersRepo.findByEmail.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
      } as any);
      emailService.sendPasswordReset.mockResolvedValue({ success: false, error: 'SMTP error' });

      const result = await service.requestReset('test@example.com');

      expect(result.sent).toBe(true);
    });
  });

  describe('verifyToken', () => {
    it('returns userId and email for valid token', async () => {
      cacheService.get.mockResolvedValue('user-1');
      usersRepo.findById.mockResolvedValue({
        id: 'user-1',
        email: 'test@example.com',
      } as any);

      const result = await service.verifyToken('valid-token');

      expect(result).toEqual({
        userId: 'user-1',
        email: 'test@example.com',
      });
    });

    it('returns null for expired/invalid token', async () => {
      cacheService.get.mockResolvedValue(null);

      const result = await service.verifyToken('expired-token');

      expect(result).toBeNull();
    });

    it('returns null for non-existent user', async () => {
      cacheService.get.mockResolvedValue('user-1');
      usersRepo.findById.mockResolvedValue(null);

      const result = await service.verifyToken('valid-token');

      expect(result).toBeNull();
    });
  });

  describe('reset', () => {
    it('resets password successfully', async () => {
      cacheService.get.mockResolvedValue('user-1');
      usersRepo.updatePassword.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
      } as any);

      const result = await service.reset('valid-token', 'newPassword123');

      expect(result.userId).toBe('user-1');
      expect(usersRepo.updatePassword).toHaveBeenCalledWith('user-1', 'hashed-new-password');
      expect(cacheService.del).toHaveBeenCalledWith(expect.stringContaining('pwd_reset:'));
      expect(usersRepo.revokeAllSessionsForUser).toHaveBeenCalledWith('user-1');
    });

    it('throws BadRequestException for invalid token', async () => {
      cacheService.get.mockResolvedValue(null);

      await expect(
        service.reset('invalid-token', 'newPassword123'),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when user not found', async () => {
      cacheService.get.mockResolvedValue('user-1');
      usersRepo.updatePassword.mockResolvedValue(null);

      await expect(
        service.reset('valid-token', 'newPassword123'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
