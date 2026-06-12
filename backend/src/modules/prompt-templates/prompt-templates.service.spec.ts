import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { PromptTemplatesService } from './prompt-templates.service';
import { PromptTemplatesRepository } from './prompt-templates.repository';

// Mock repository
function createMockRepo(): jest.Mocked<PromptTemplatesRepository> {
  return {
    findSystemTemplateCount: jest.fn().mockResolvedValue(0),
    createMany: jest.fn().mockResolvedValue(undefined),
    countByCategory: jest.fn().mockResolvedValue({}),
    create: jest.fn().mockImplementation(async (args) => ({
      id: args.id,
      name: args.name,
      description: args.description ?? null,
      content: args.content,
      category: args.category,
      tags: args.tags ?? null,
      target_type: args.targetType,
      is_public: args.isPublic,
      usage_count: 0,
      user_id: args.userId ?? null,
      created_at: new Date(),
      updated_at: new Date(),
    })),
    findById: jest.fn().mockResolvedValue(null),
    list: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    listFavoriteIds: jest.fn().mockResolvedValue([]),
    update: jest.fn().mockImplementation(async (id, data) => ({
      id,
      name: 'Updated',
      description: null,
      content: '{prompt}',
      category: 'style',
      tags: null,
      target_type: 'image',
      is_public: true,
      usage_count: 0,
      user_id: null,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
    })),
    hardDelete: jest.fn().mockResolvedValue(undefined),
    getFavorite: jest.fn().mockResolvedValue(null),
    addFavorite: jest.fn().mockResolvedValue(undefined),
    removeFavorite: jest.fn().mockResolvedValue(undefined),
    incrementUsage: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<PromptTemplatesRepository>;
}

describe('PromptTemplatesService', () => {
  let service: PromptTemplatesService;
  let repo: jest.Mocked<PromptTemplatesRepository>;

  beforeEach(() => {
    repo = createMockRepo();
    service = new PromptTemplatesService(repo);
  });

  describe('initDefaults', () => {
    it('inserts default templates when none exist', async () => {
      repo.findSystemTemplateCount.mockResolvedValue(0);

      const result = await service.initDefaults();

      expect(repo.createMany).toHaveBeenCalled();
      expect(result.inserted).toBeGreaterThan(0);
      expect(result.skipped).toBe(0);
    });

    it('skips insertion when templates already exist', async () => {
      repo.findSystemTemplateCount.mockResolvedValue(8);

      const result = await service.initDefaults();

      expect(repo.createMany).not.toHaveBeenCalled();
      expect(result.inserted).toBe(0);
      expect(result.skipped).toBe(8);
    });
  });

  describe('categories', () => {
    it('returns default categories with counts', async () => {
      repo.countByCategory.mockResolvedValue({ style: 3, character: 2 });

      const result = await service.categories();

      expect(result).toHaveLength(7);
      expect(result.find((c) => c.value === 'style')?.count).toBe(3);
      expect(result.find((c) => c.value === 'character')?.count).toBe(2);
    });
  });

  describe('create', () => {
    it('creates a new template', async () => {
      const result = await service.create('user-1', {
        name: 'Custom Template',
        content: '{prompt}, custom style',
        category: 'style',
        targetType: 'image',
        isPublic: false,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Custom Template',
          userId: 'user-1',
          isPublic: false,
        }),
      );
      expect(result.id).toBeDefined();
    });
  });

  describe('getById', () => {
    it('returns template when found', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        name: 'Test Template',
        description: null,
        content: '{prompt}',
        category: 'style',
        tags: null,
        target_type: 'image',
        is_public: true,
        usage_count: 0,
        user_id: 'user-1',
        created_at: new Date(),
        updated_at: new Date(),
      } as any);

      const result = await service.getById('tmpl-1', 'user-1');

      expect(result.id).toBe('tmpl-1');
      expect(result.is_favorite).toBeDefined();
    });

    it('throws NotFoundException for non-existent template', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.getById('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('marks favorite templates', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        name: 'Test Template',
        description: null,
        content: '{prompt}',
        category: 'style',
        tags: null,
        target_type: 'image',
        is_public: true,
        usage_count: 0,
        user_id: 'user-1',
        created_at: new Date(),
        updated_at: new Date(),
      } as any);
      repo.listFavoriteIds.mockResolvedValue(['tmpl-1']);

      const result = await service.getById('tmpl-1', 'user-1');

      expect(result.is_favorite).toBe(true);
    });
  });

  describe('list', () => {
    it('returns paginated templates', async () => {
      repo.list.mockResolvedValue({
        items: [
          { id: 'tmpl-1', name: 'Template 1', description: null, content: '{prompt}', category: 'style', tags: null, target_type: 'image', is_public: true, usage_count: 0, user_id: null, created_at: new Date(), updated_at: new Date() },
          { id: 'tmpl-2', name: 'Template 2', description: null, content: '{prompt}', category: 'style', tags: null, target_type: 'image', is_public: true, usage_count: 0, user_id: null, created_at: new Date(), updated_at: new Date() },
        ],
        total: 2,
      });

      const result = await service.list({
        userId: 'user-1',
        page: 1,
        pageSize: 10,
      });

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
    });
  });

  describe('update', () => {
    it('updates an owned template', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        user_id: 'user-1',
        created_at: new Date(),
        updated_at: new Date(),
      } as any);

      const result = await service.update('tmpl-1', 'user-1', {
        name: 'Updated Name',
      });

      expect(repo.update).toHaveBeenCalledWith(
        'tmpl-1',
        expect.objectContaining({ name: 'Updated Name' }),
      );
    });

    it('throws NotFoundException for non-existent template', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('missing', 'user-1', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException for non-owned template', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        user_id: 'other-user',
        created_at: new Date(),
        updated_at: new Date(),
      } as any);

      await expect(
        service.update('tmpl-1', 'user-1', { name: 'X' }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows updating system templates (no user_id)', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-system',
        user_id: null,
        created_at: new Date(),
        updated_at: new Date(),
      } as any);

      const result = await service.update('tmpl-system', 'user-1', {
        name: 'Updated System Template',
      });

      expect(repo.update).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes an owned template', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        user_id: 'user-1',
      } as any);

      await service.remove('tmpl-1', 'user-1');

      expect(repo.hardDelete).toHaveBeenCalledWith('tmpl-1');
    });

    it('throws ForbiddenException for non-owned template', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        user_id: 'other-user',
      } as any);

      await expect(service.remove('tmpl-1', 'user-1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('toggleFavorite', () => {
    it('adds favorite when not exists', async () => {
      repo.getFavorite.mockResolvedValue(null);

      const result = await service.toggleFavorite('tmpl-1', 'user-1');

      expect(result).toBe(true);
      expect(repo.addFavorite).toHaveBeenCalledWith('user-1', 'tmpl-1');
    });

    it('removes favorite when exists', async () => {
      repo.getFavorite.mockResolvedValue({ id: 'fav-1' } as any);

      const result = await service.toggleFavorite('tmpl-1', 'user-1');

      expect(result).toBe(false);
      expect(repo.removeFavorite).toHaveBeenCalledWith('user-1', 'tmpl-1');
    });
  });

  describe('apply', () => {
    it('renders template with user prompt', async () => {
      repo.findById.mockResolvedValue({
        id: 'tmpl-1',
        content: '{prompt}, highly detailed, 8k',
      } as any);

      const result = await service.apply('tmpl-1', 'A beautiful sunset');

      expect(result).toBe('A beautiful sunset, highly detailed, 8k');
      expect(repo.incrementUsage).toHaveBeenCalledWith('tmpl-1');
    });

    it('throws NotFoundException for non-existent template', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.apply('missing', 'prompt')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
