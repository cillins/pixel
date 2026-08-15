import { NotFoundException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { ProjectsRepository } from './projects.repository';

// Mock ProjectsRepository
function createMockRepo(): jest.Mocked<ProjectsRepository> {
  return {
    create: jest.fn().mockImplementation(async (args) => ({
      id: `proj-${Date.now()}`,
      name: args.name,
      description: args.description ?? null,
      type: args.type,
      status: 'draft',
      user_id: args.userId ?? null,
      chapters: args.chapters ?? null,
      style_params: args.styleParams ?? null,
      created_at: Date.now() / 1000,
      updated_at: Date.now() / 1000,
      deleted_at: null,
    })),
    findById: jest.fn().mockResolvedValue(null),
    findWorkspaceById: jest.fn().mockResolvedValue(null),
    list: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    update: jest.fn().mockImplementation(async (id, data) => ({
      id,
      ...data,
      updated_at: Date.now() / 1000,
    })),
    softDelete: jest.fn().mockResolvedValue(undefined),
    db: {} as any,
  } as unknown as jest.Mocked<ProjectsRepository>;
}

describe('ProjectsService', () => {
  let service: ProjectsService;
  let repo: jest.Mocked<ProjectsRepository>;

  beforeEach(() => {
    repo = createMockRepo();
    service = new ProjectsService(repo);
  });

  describe('create', () => {
    it('creates a project with default type', async () => {
      const result = await service.create(
        { name: 'Test Project', description: 'A test project', type: 'canvas' },
        'user-1',
      );

      expect(repo.create).toHaveBeenCalledTimes(1);
      expect(result.name).toBe('Test Project');
      expect(result.type).toBe('canvas');
      expect(result.user_id).toBe('user-1');
    });

    it('creates a project with custom type', async () => {
      const result = await service.create(
        { name: 'Comic Project', type: 'comic' },
        'user-1',
      );

      expect(result.type).toBe('comic');
    });

    it('creates project without userId', async () => {
      const result = await service.create({ name: 'Anonymous Project', type: 'canvas' });

      expect(result.user_id).toBeNull();
    });
  });

  describe('getById', () => {
    it('returns project when found', async () => {
      const mockProject = {
        id: 'proj-1',
        name: 'Test Project',
        user_id: 'user-1',
      };
      repo.findWorkspaceById.mockResolvedValue(mockProject as any);

      const result = await service.getById('proj-1', 'user-1');

      expect(result).toEqual(mockProject);
      expect(repo.findWorkspaceById).toHaveBeenCalledWith('proj-1', 'user-1');
    });

    it('throws NotFoundException when project not found', async () => {
      repo.findWorkspaceById.mockResolvedValue(null);

      await expect(service.getById('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('list', () => {
    it('returns paginated projects', async () => {
      const mockProjects = [
        { id: 'proj-1', name: 'Project 1' },
        { id: 'proj-2', name: 'Project 2' },
      ];
      repo.list.mockResolvedValue(mockProjects as any);
      repo.count.mockResolvedValue(2);

      const result = await service.list(
        { page: 1, page_size: 10 },
        'user-1',
      );

      expect(result.items).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.page_size).toBe(10);
    });

    it('passes status filter to repository', async () => {
      await service.list(
        { page: 1, page_size: 20, status: 'draft' },
        'user-1',
      );

      expect(repo.list).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'draft' }),
      );
    });

    it('parses sort parameter correctly', async () => {
      await service.list(
        { page: 1, page_size: 20, sort: 'name:asc' },
        'user-1',
      );

      expect(repo.list).toHaveBeenCalledWith(
        expect.objectContaining({
          sort: { field: 'name', direction: 'asc' },
        }),
      );
    });

    it('ignores invalid sort field', async () => {
      await service.list(
        { page: 1, page_size: 20, sort: 'invalid_field:desc' },
        'user-1',
      );

      expect(repo.list).toHaveBeenCalledWith(
        expect.objectContaining({ sort: undefined }),
      );
    });
  });

  describe('update', () => {
    it('updates existing project', async () => {
      repo.findById.mockResolvedValue({ id: 'proj-1', user_id: 'user-1' } as any);

      const result = await service.update(
        'proj-1',
        { name: 'Updated Name', description: 'New description' },
        'user-1',
      );

      expect(repo.update).toHaveBeenCalledWith(
        'proj-1',
        expect.objectContaining({
          name: 'Updated Name',
          description: 'New description',
        }),
      );
    });

    it('throws NotFoundException for non-existent project', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(
        service.update('missing', { name: 'X' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('updates only provided fields', async () => {
      repo.findById.mockResolvedValue({ id: 'proj-1' } as any);

      await service.update('proj-1', { resolution: '1920x1080' }, 'user-1');

      expect(repo.update).toHaveBeenCalledWith(
        'proj-1',
        expect.not.objectContaining({ name: expect.anything() }),
      );
    });
  });

  describe('softDelete', () => {
    it('soft-deletes existing project', async () => {
      repo.findById.mockResolvedValue({ id: 'proj-1' } as any);

      await service.softDelete('proj-1', 'user-1');

      expect(repo.softDelete).toHaveBeenCalledWith('proj-1');
    });

    it('throws NotFoundException for non-existent project', async () => {
      repo.findById.mockResolvedValue(null);

      await expect(service.softDelete('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
