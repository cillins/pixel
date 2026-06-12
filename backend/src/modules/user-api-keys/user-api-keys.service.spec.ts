import { NotFoundException } from '@nestjs/common';
import { UserApiKeysService } from './user-api-keys.service';
import { UserApiKeysRepository } from './user-api-keys.repository';
import { ApiKeyCipher } from '../../common/crypto/api-key-cipher';
import { PrismaService } from '../../common/prisma/prisma.service';

// Mock dependencies
function createMockRepo(): jest.Mocked<UserApiKeysRepository> {
  return {
    listByUser: jest.fn().mockResolvedValue([]),
    findById: jest.fn().mockResolvedValue(null),
    findActiveByUserAndProvider: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(async (args) => ({
      id: args.id,
      user_id: args.userId,
      provider: args.provider,
      name: args.name ?? null,
      encrypted_key: args.encryptedKey,
      is_active: true,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
      last_used_at: null,
      usage_count: 0,
      extra_config: args.extraConfig ?? null,
    })),
    update: jest.fn().mockResolvedValue({ count: 1 }),
    delete: jest.fn().mockResolvedValue(1),
    markUsed: jest.fn().mockResolvedValue(undefined),
    adminList: jest.fn().mockResolvedValue({ total: 0, items: [] }),
    adminRevoke: jest.fn().mockResolvedValue(1),
    findUserTasks: jest.fn().mockResolvedValue([]),
  } as unknown as jest.Mocked<UserApiKeysRepository>;
}

function createMockCipher(): jest.Mocked<ApiKeyCipher> {
  return {
    encrypt: jest.fn().mockImplementation((plain) => `encrypted-${plain}`),
    decrypt: jest.fn().mockImplementation((encrypted) => encrypted.replace('encrypted-', '')),
  } as unknown as jest.Mocked<ApiKeyCipher>;
}

function createMockPrisma(): jest.Mocked<PrismaService> {
  return {} as jest.Mocked<PrismaService>;
}

describe('UserApiKeysService', () => {
  let service: UserApiKeysService;
  let repo: jest.Mocked<UserApiKeysRepository>;
  let cipher: jest.Mocked<ApiKeyCipher>;

  beforeEach(() => {
    repo = createMockRepo();
    cipher = createMockCipher();
    service = new UserApiKeysService(createMockPrisma(), repo, cipher);
  });

  describe('list', () => {
    it('returns API keys for a user', async () => {
      repo.listByUser.mockResolvedValue([
        {
          id: 'key-1',
          user_id: 'user-1',
          provider: 'dashscope',
          name: 'My Key',
          encrypted_key: 'encrypted-sk-123',
          is_active: true,
          created_at: Date.now() / 1000,
          updated_at: Date.now() / 1000,
          last_used_at: null,
          usage_count: 0,
          extra_config: null,
        },
      ] as any);

      const result = await service.list('user-1', false);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('key-1');
      expect(result[0].maskedKey).toBeDefined();
    });
  });

  describe('get', () => {
    it('returns API key when found and user matches', async () => {
      repo.findById.mockResolvedValue({
        id: 'key-1',
        user_id: 'user-1',
        provider: 'dashscope',
        encrypted_key: 'encrypted-sk-123',
      } as any);

      const result = await service.get('key-1', 'user-1');

      expect(result.id).toBe('key-1');
    });

    it('throws NotFoundException when key not found', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.get('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('throws NotFoundException when user does not own key', async () => {
      repo.findById.mockResolvedValue({
        id: 'key-1',
        user_id: 'other-user',
      } as any);

      await expect(service.get('key-1', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('creates an encrypted API key', async () => {
      const result = await service.create('user-1', {
        provider: 'dashscope',
        apiKey: 'sk-test-key',
        name: 'Test Key',
      });

      expect(cipher.encrypt).toHaveBeenCalledWith('sk-test-key');
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'user-1',
          provider: 'dashscope',
          encryptedKey: 'encrypted-sk-test-key',
        }),
      );
      expect(result.id).toBeDefined();
    });
  });

  describe('update', () => {
    it('updates an existing API key', async () => {
      repo.findById.mockResolvedValue({
        id: 'key-1',
        user_id: 'user-1',
      } as any);

      const result = await service.update('key-1', 'user-1', {
        name: 'Updated Name',
      });

      expect(repo.update).toHaveBeenCalledWith(
        'key-1',
        'user-1',
        expect.objectContaining({ name: 'Updated Name' }),
      );
    });

    it('throws NotFoundException for non-existent key', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('missing', 'user-1', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes an existing API key', async () => {
      repo.delete.mockResolvedValue(1);

      await service.remove('key-1', 'user-1');

      expect(repo.delete).toHaveBeenCalledWith('key-1', 'user-1');
    });

    it('throws NotFoundException when key not found', async () => {
      repo.delete.mockResolvedValue(0);

      await expect(service.remove('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('verify', () => {
    it('returns valid for properly formatted key', async () => {
      repo.findById.mockResolvedValue({
        id: 'key-1',
        user_id: 'user-1',
        provider: 'dashscope',
        encrypted_key: 'encrypted-sk-test',
      } as any);

      const result = await service.verify('key-1', 'user-1');

      expect(result.valid).toBe(true);
      expect(result.provider).toBe('dashscope');
    });

    it('returns invalid for wrong format key', async () => {
      repo.findById.mockResolvedValue({
        id: 'key-1',
        user_id: 'user-1',
        provider: 'dashscope',
        encrypted_key: 'encrypted-invalid-key',
      } as any);

      const result = await service.verify('key-1', 'user-1');

      expect(result.valid).toBe(false);
    });
  });

  describe('getDecryptedKey', () => {
    it('returns decrypted key for active key', async () => {
      repo.findActiveByUserAndProvider.mockResolvedValue({
        id: 'key-1',
        encrypted_key: 'encrypted-sk-test',
      } as any);

      const result = await service.getDecryptedKey('user-1', 'dashscope');

      expect(result).toBe('sk-test');
    });

    it('returns null when no active key found', async () => {
      repo.findActiveByUserAndProvider.mockResolvedValue(null);

      const result = await service.getDecryptedKey('user-1', 'dashscope');

      expect(result).toBeNull();
    });
  });
});
