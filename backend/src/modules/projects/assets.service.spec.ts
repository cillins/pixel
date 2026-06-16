import { AssetsService } from './assets.service';
import { AssetsRepository, AssetRow } from './assets.repository';

// Minimal mock of AssetsRepository
function createMockRepo(): jest.Mocked<AssetsRepository> {
  return {
    list: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    findById: jest.fn().mockResolvedValue(null),
    findByNameAndType: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockImplementation(async (args) => ({
      id: args.id,
      project_id: args.projectId,
      type: args.type,
      name: args.name,
      desc: args.desc ?? null,
      tags: args.tags ?? '[]',
      image_url: args.imageUrl ?? null,
      image_urls: args.imageUrls ?? null,
      video_urls: args.videoUrls ?? null,
      image_prompt: args.imagePrompt ?? null,
      extra_data: args.extraData ?? null,
      generations: null,
      deleted_at: null,
    } satisfies Partial<AssetRow>)),
    update: jest.fn().mockImplementation(async (id, data) => ({
      id,
      ...data,
    })),
    softDelete: jest.fn().mockResolvedValue(undefined),
    getProjectStoryboards: jest.fn().mockResolvedValue([]),
    updateStoryboard: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  } as unknown as jest.Mocked<AssetsRepository>;
}

describe('AssetsService', () => {
  let service: AssetsService;
  let repo: jest.Mocked<AssetsRepository>;

  beforeEach(() => {
    repo = createMockRepo();
    service = new AssetsService(repo);
  });

  describe('list', () => {
    it('returns empty list for no assets', async () => {
      const result = await service.list('proj-1', {
        asset_type: undefined,
        search_query: undefined,
        limit: 20,
        offset: 0,
      });
      expect(result.items).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('passes filters to repository', async () => {
      repo.count.mockResolvedValue(5);
      await service.list('proj-1', {
        asset_type: 'character',
        search_query: 'Alice',
        limit: 10,
        offset: 0,
      });
      expect(repo.list).toHaveBeenCalledWith({
        projectId: 'proj-1',
        assetType: 'character',
        searchQuery: 'Alice',
        limit: 10,
        offset: 0,
      });
    });
  });

  describe('addAsset', () => {
    it('creates a new character asset', async () => {
      const result = await service.addAsset('proj-1', {
        type: 'character',
        name: 'Alice',
        desc: 'Main character',
        tags: ['hero'],
        age: '25',
        gender: 'female',
        role: 'protagonist',
      } as any);

      expect(repo.create).toHaveBeenCalledTimes(1);
      const callArgs = repo.create.mock.calls[0][0];
      expect(callArgs.projectId).toBe('proj-1');
      expect(callArgs.type).toBe('character');
      expect(callArgs.name).toBe('Alice');
    });

    it('skips duplicate asset (same name + type)', async () => {
      repo.findByNameAndType.mockResolvedValue({
        id: 'existing-id',
        name: 'Alice',
        type: 'character',
      } as AssetRow);

      const result = await service.addAsset('proj-1', {
        type: 'character',
        name: 'Alice',
        desc: '',
        tags: [],
      } as any);

      expect(repo.create).not.toHaveBeenCalled();
    });

    it('creates a scene asset with extra_data', async () => {
      const result = await service.addAsset('proj-1', {
        type: 'scene',
        name: 'Forest',
        desc: 'Dark forest',
        tags: [],
        location: 'Enchanted Forest',
        time_of_day: 'night',
        atmosphere: 'mysterious',
      } as any);

      expect(repo.create).toHaveBeenCalledTimes(1);
      const callArgs = repo.create.mock.calls[0][0];
      expect(callArgs.type).toBe('scene');
      // Extra data should contain scene-specific fields
      const extra = typeof callArgs.extraData === 'string'
        ? JSON.parse(callArgs.extraData)
        : (callArgs.extraData ?? {});
      expect(extra.location).toBe('Enchanted Forest');
    });
  });

  describe('batchAddAssets', () => {
    it('creates multiple assets and returns count', async () => {
      const result = await service.batchAddAssets('proj-1', [
        { type: 'character', name: 'Bob', desc: '', tags: [] },
        { type: 'character', name: 'Charlie', desc: '', tags: [] },
        { type: 'scene', name: 'Office', desc: '', tags: [] },
      ] as any);

      expect(repo.create).toHaveBeenCalledTimes(3);
      expect(result).toHaveProperty('created');
      expect(result).toHaveProperty('skipped');
    });

    it('preserves provided ids so storyboards can reference initialized assets', async () => {
      await service.batchAddAssets('proj-1', [
        { id: 'char-1', type: 'character', name: 'Bob', desc: '', tags: [] },
      ] as any);

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'char-1',
          projectId: 'proj-1',
          type: 'character',
          name: 'Bob',
        }),
      );
    });

    it('skips duplicates in batch', async () => {
      repo.findByNameAndType
        .mockResolvedValueOnce({ id: 'existing', name: 'Bob', type: 'character' } as AssetRow)
        .mockResolvedValue(null);

      const result = await service.batchAddAssets('proj-1', [
        { type: 'character', name: 'Bob', desc: '', tags: [] },
        { type: 'character', name: 'NewChar', desc: '', tags: [] },
      ] as any);

      expect(repo.create).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateAsset', () => {
    it('updates an existing asset', async () => {
      repo.findById.mockResolvedValue({ id: 'asset-1', project_id: 'proj-1', type: 'character' } as AssetRow);

      await service.updateAsset('proj-1', 'asset-1', {
        name: 'Updated Name',
        desc: 'Updated description',
      } as any);

      expect(repo.update).toHaveBeenCalledTimes(1);
    });

    it('throws NotFoundException for non-existent asset', async () => {
      await expect(
        service.updateAsset('proj-1', 'missing', { name: 'X' } as any),
      ).rejects.toThrow();
    });
  });

  describe('deleteAsset', () => {
    it('soft-deletes an asset', async () => {
      repo.findById.mockResolvedValue({ id: 'asset-1', project_id: 'proj-1' } as AssetRow);

      await service.deleteAsset('proj-1', 'asset-1');
      expect(repo.softDelete).toHaveBeenCalledWith('asset-1');
    });
  });
});
