import { UnauthorizedException, ConflictException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service';
import { UsersRepository } from './auth.repository';

// Mock bcrypt
jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  compare: jest.fn().mockResolvedValue(true),
}));

// Mock dependencies
function createMockUsersRepo(): jest.Mocked<UsersRepository> {
  return {
    findByUsername: jest.fn().mockResolvedValue(null),
    findByEmail: jest.fn().mockResolvedValue(null),
    findById: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(async (args) => ({
      id: `user-${Date.now()}`,
      username: args.username,
      email: args.email ?? null,
      password_hash: args.passwordHash,
      is_active: true,
      is_superuser: false,
      roles: [],
      permissions: [],
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
    })),
    updateLastLogin: jest.fn().mockResolvedValue(undefined),
    storeSession: jest.fn().mockResolvedValue({ id: 'session-1' }),
    findSessionById: jest.fn().mockResolvedValue(null),
    revokeSessionById: jest.fn().mockResolvedValue(undefined),
    revokeAllSessionsForUser: jest.fn().mockResolvedValue(undefined),
    listSessionsByUser: jest.fn().mockResolvedValue([]),
    revokeUserSession: jest.fn().mockResolvedValue(true),
    updateAvatarUrl: jest.fn().mockResolvedValue(undefined),
    updatePassword: jest.fn().mockResolvedValue(null),
  } as unknown as jest.Mocked<UsersRepository>;
}

function createMockJwtService(): jest.Mocked<JwtService> {
  return {
    signAsync: jest.fn().mockResolvedValue('mock-token'),
    verifyAsync: jest.fn().mockResolvedValue({
      sub: 'user-1',
      username: 'testuser',
      type: 'refresh',
      sid: 'session-1',
      fam: 'fam-1',
    }),
  } as unknown as jest.Mocked<JwtService>;
}

describe('AuthService', () => {
  let service: AuthService;
  let usersRepo: jest.Mocked<UsersRepository>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(() => {
    usersRepo = createMockUsersRepo();
    jwtService = createMockJwtService();
    service = new AuthService(usersRepo, jwtService);
    jest.clearAllMocks();
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  describe('register', () => {
    it('registers a new user successfully', async () => {
      const result = await service.register({
        username: 'newuser',
        email: 'new@example.com',
        password: 'password123',
      });

      expect(usersRepo.findByUsername).toHaveBeenCalledWith('newuser');
      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 10);
      expect(usersRepo.create).toHaveBeenCalled();
      expect(result.username).toBe('newuser');
    });

    it('throws ConflictException for existing username', async () => {
      usersRepo.findByUsername.mockResolvedValue({ id: 'existing', username: 'newuser' } as any);

      await expect(
        service.register({ username: 'newuser', password: 'password123' }),
      ).rejects.toThrow(ConflictException);
    });

    it('throws ConflictException for existing email', async () => {
      usersRepo.findByEmail.mockResolvedValue({ id: 'existing', email: 'test@example.com' } as any);

      await expect(
        service.register({ username: 'newuser', email: 'test@example.com', password: 'password123' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('login', () => {
    it('logs in successfully with valid credentials', async () => {
      usersRepo.findByUsername.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
        password_hash: 'hashed-password',
        is_active: true,
        is_superuser: false,
      } as any);

      const result = await service.login({
        username: 'testuser',
        password: 'password123',
      });

      expect(usersRepo.updateLastLogin).toHaveBeenCalledWith('user-1');
      expect(result.username).toBe('testuser');
    });

    it('throws UnauthorizedException for non-existent user', async () => {
      usersRepo.findByUsername.mockResolvedValue(null);

      await expect(
        service.login({ username: 'unknown', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for inactive user', async () => {
      usersRepo.findByUsername.mockResolvedValue({
        id: 'user-1',
        is_active: false,
      } as any);

      await expect(
        service.login({ username: 'testuser', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for wrong password', async () => {
      usersRepo.findByUsername.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        is_active: true,
        password_hash: 'hashed-password',
      } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ username: 'testuser', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('issueTokens', () => {
    it('returns access and refresh tokens', async () => {
      const user = {
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
        is_active: true,
        is_superuser: false,
        roles: [],
        permissions: [],
      };

      const result = await service.issueTokens(user);

      expect(result.access_token).toBe('mock-token');
      expect(result.refresh_token).toBe('mock-token');
      expect(result.token_type).toBe('bearer');
      expect(result.user.username).toBe('testuser');
    });
  });

  describe('refresh', () => {
    it('refreshes tokens with valid refresh token', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        username: 'testuser',
        type: 'refresh',
        sid: 'session-1',
        fam: 'fam-1',
      } as any);

      usersRepo.findSessionById.mockResolvedValue({
        id: 'session-1',
        user_id: 'user-1',
        status: 'active',
        expires_at: Date.now() / 1000 + 86400,
      } as any);

      usersRepo.findById.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        is_active: true,
      } as any);

      const result = await service.refresh('valid-refresh-token');

      expect(result.access_token).toBeDefined();
      expect(usersRepo.revokeSessionById).toHaveBeenCalledWith('session-1');
    });

    it('throws UnauthorizedException for invalid token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

      await expect(service.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException for expired session', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        type: 'refresh',
        sid: 'session-1',
      } as any);

      usersRepo.findSessionById.mockResolvedValue({
        id: 'session-1',
        status: 'active',
        expires_at: Date.now() / 1000 - 1000, // expired
      } as any);

      await expect(service.refresh('expired-token')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('revokes session on logout', async () => {
      jwtService.verifyAsync.mockResolvedValue({
        sub: 'user-1',
        type: 'refresh',
        sid: 'session-1',
      } as any);

      await service.logout('valid-token');

      expect(usersRepo.revokeSessionById).toHaveBeenCalledWith('session-1');
    });

    it('does nothing for invalid token', async () => {
      jwtService.verifyAsync.mockRejectedValue(new Error('invalid'));

      await service.logout('invalid-token');

      expect(usersRepo.revokeSessionById).not.toHaveBeenCalled();
    });
  });

  describe('getUserById', () => {
    it('returns user payload when found', async () => {
      usersRepo.findById.mockResolvedValue({
        id: 'user-1',
        username: 'testuser',
        email: 'test@example.com',
        is_active: true,
        is_superuser: false,
      } as any);

      const result = await service.getUserById('user-1');

      expect(result.id).toBe('user-1');
      expect(result.username).toBe('testuser');
    });

    it('throws BadRequestException when user not found', async () => {
      usersRepo.findById.mockResolvedValue(null);

      await expect(service.getUserById('missing')).rejects.toThrow(BadRequestException);
    });
  });

  describe('listSessions', () => {
    it('returns user sessions', async () => {
      usersRepo.listSessionsByUser.mockResolvedValue([
        { id: 'session-1', status: 'active' },
        { id: 'session-2', status: 'revoked' },
      ] as any);

      const result = await service.listSessions('user-1', true);

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('revokeSession', () => {
    it('revokes a specific session', async () => {
      usersRepo.revokeUserSession.mockResolvedValue(true);

      const result = await service.revokeSession('user-1', 'session-1', 'session-1');

      expect(result.revoked).toBe(true);
      expect(result.current).toBe(true);
    });

    it('throws BadRequestException for non-existent session', async () => {
      usersRepo.revokeUserSession.mockResolvedValue(false);

      await expect(
        service.revokeSession('user-1', 'missing'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('revokeAllSessions', () => {
    it('revokes all sessions for user', async () => {
      usersRepo.listSessionsByUser.mockResolvedValue([
        { id: 'session-1', status: 'revoked' },
        { id: 'session-2', status: 'revoked' },
      ] as any);

      const result = await service.revokeAllSessions('user-1');

      expect(result.all_devices).toBe(true);
      expect(result.revoked_sessions).toBe(2);
    });
  });
});
