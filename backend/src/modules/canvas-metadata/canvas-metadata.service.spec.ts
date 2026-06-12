import { NotFoundException } from '@nestjs/common';
import { CanvasMetadataService } from './canvas-metadata.service';
import { CanvasMetadataRepository } from './canvas-metadata.repository';
import { ProjectsRepository } from '../projects/projects.repository';

// Mock repositories
function createMockRepo(): jest.Mocked<CanvasMetadataRepository> {
  return {
    create: jest.fn().mockImplementation(async (args) => ({
      id: `canvas-${Date.now()}`,
      project_id: args.projectId,
      canvas_type: args.data.canvas_type,
      related_entity_type: args.data.related_entity_type,
      related_entity_id: args.data.related_entity_id,
      name: args.data.name,
      description: args.data.description ?? null,
      order_index: args.data.order_index,
      is_pinned: args.data.is_pinned ?? false,
      tags: args.data.tags ?? [],
      node_count: args.data.node_count ?? 0,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
      deleted_at: null,
    })),
    findById: jest.fn().mockResolvedValue(null),
    findByRelatedEntity: jest.fn().mockResolvedValue(null),
    listForProject: jest.fn().mockResolvedValue([]),
    getMaxOrderIndex: jest.fn().mockResolvedValue(0),
    createContentRow: jest.fn().mockResolvedValue(undefined),
    incrementAccess: jest.fn().mockImplementation(async (id) => ({
      id,
      access_count: 1,
    })),
    update: jest.fn().mockImplementation(async (id, data) => ({ id, ...data })),
    softDelete: jest.fn().mockResolvedValue(undefined),
    hardDelete: jest.fn().mockResolvedValue(undefined),
    findAssetById: jest.fn().mockResolvedValue(null),
    findStoryboardById: jest.fn().mockResolvedValue(null),
  } as unknown as jest.Mocked<CanvasMetadataRepository>;
}

function createMockProjectsRepo(): jest.Mocked<ProjectsRepository> {
  return {
    findById: jest.fn().mockResolvedValue({ id: 'proj-1' }),
    create: jest.fn(),
    list: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    db: {} as any,
  } as unknown as jest.Mocked<ProjectsRepository>;
}

describe('CanvasMetadataService', () => {
  let service: CanvasMetadataService;
  let repo: jest.Mocked<CanvasMetadataRepository>;
  let projectsRepo: jest.Mocked<ProjectsRepository>;

  beforeEach(() => {
    repo = createMockRepo();
    projectsRepo = createMockProjectsRepo();
    service = new CanvasMetadataService(repo, projectsRepo);
  });

  describe('listForProject', () => {
    it('returns canvas metadata for a project', async () => {
      const mockCanvases = [
        { id: 'canvas-1', name: 'Canvas 1' },
        { id: 'canvas-2', name: 'Canvas 2' },
      ];
      repo.listForProject.mockResolvedValue(mockCanvases as any);

      const result = await service.listForProject({ projectId: 'proj-1' });

      expect(result).toHaveLength(2);
      expect(repo.listForProject).toHaveBeenCalledWith({
        projectId: 'proj-1',
        canvasType: undefined,
        includeDeleted: undefined,
      });
    });

    it('throws NotFoundException for non-existent project', async () => {
      projectsRepo.findById.mockResolvedValue(null);

      await expect(
        service.listForProject({ projectId: 'missing' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getById', () => {
    it('returns canvas and increments access count', async () => {
      repo.findById.mockResolvedValue({
        id: 'canvas-1',
        name: 'Test Canvas',
        access_count: 0,
      } as any);
      repo.incrementAccess.mockResolvedValue({
        id: 'canvas-1',
        access_count: 1,
      } as any);

      const result = await service.getById('canvas-1');

      expect(result.id).toBe('canvas-1');
      expect(repo.incrementAccess).toHaveBeenCalledWith('canvas-1');
    });

    it('throws NotFoundException for non-existent canvas', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.getById('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('creates a general canvas with auto-incremented order', async () => {
      repo.getMaxOrderIndex.mockResolvedValue(5);

      const result = await service.create('proj-1', {
        name: 'New Canvas',
        canvas_type: 'general',
        is_pinned: false,
        tags: [],
        node_count: 0,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: 'proj-1',
          data: expect.objectContaining({
            order_index: 6, // max + 1
          }),
        }),
      );
      expect(repo.createContentRow).toHaveBeenCalled();
    });

    it('creates canvas with explicit order for non-general type', async () => {
      const result = await service.create('proj-1', {
        name: 'Asset Canvas',
        canvas_type: 'asset',
        order_index: 3,
        is_pinned: false,
        tags: [],
        node_count: 0,
      });

      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            order_index: 3,
          }),
        }),
      );
    });
  });

  describe('update', () => {
    it('updates an existing canvas', async () => {
      repo.findById.mockResolvedValue({ id: 'canvas-1' } as any);

      await service.update('canvas-1', {
        name: 'Updated Name',
        description: 'New description',
      });

      expect(repo.update).toHaveBeenCalledWith(
        'canvas-1',
        expect.objectContaining({
          name: 'Updated Name',
          description: 'New description',
        }),
      );
    });

    it('throws NotFoundException for non-existent canvas', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('missing', { name: 'X' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('soft-deletes by default', async () => {
      repo.findById.mockResolvedValue({ id: 'canvas-1' } as any);

      await service.remove('canvas-1');

      expect(repo.softDelete).toHaveBeenCalledWith('canvas-1');
      expect(repo.hardDelete).not.toHaveBeenCalled();
    });

    it('hard-deletes when specified', async () => {
      repo.findById.mockResolvedValue({ id: 'canvas-1' } as any);

      await service.remove('canvas-1', true);

      expect(repo.hardDelete).toHaveBeenCalledWith('canvas-1');
      expect(repo.softDelete).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for non-existent canvas', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.remove('missing')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});

