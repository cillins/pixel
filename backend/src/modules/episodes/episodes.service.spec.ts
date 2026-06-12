import { NotFoundException } from '@nestjs/common';
import { EpisodesService } from './episodes.service';
import { EpisodesRepository } from './episodes.repository';
import { ProjectsRepository } from '../projects/projects.repository';

// Mock repositories
function createMockEpisodesRepo(): jest.Mocked<EpisodesRepository> {
  return {
    create: jest.fn().mockImplementation(async (args) => ({
      id: `ep-${Date.now()}`,
      project_id: args.projectId,
      title: args.title,
      order_index: args.order ?? 0,
      desc: args.desc ?? null,
      content: args.content ?? null,
      status: args.status ?? 'draft',
      deleted_at: null,
    })),
    listForProject: jest.fn().mockResolvedValue([]),
    findByIdInProject: jest.fn().mockResolvedValue(null),
    update: jest.fn().mockImplementation(async (id, data) => ({ id, ...data })),
    softDelete: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<EpisodesRepository>;
}

function createMockProjectsRepo(): jest.Mocked<ProjectsRepository> {
  return {
    findById: jest.fn().mockResolvedValue({ id: 'proj-1', name: 'Test Project' }),
    create: jest.fn(),
    list: jest.fn(),
    count: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    db: {} as any,
  } as unknown as jest.Mocked<ProjectsRepository>;
}

describe('EpisodesService', () => {
  let service: EpisodesService;
  let episodesRepo: jest.Mocked<EpisodesRepository>;
  let projectsRepo: jest.Mocked<ProjectsRepository>;

  beforeEach(() => {
    episodesRepo = createMockEpisodesRepo();
    projectsRepo = createMockProjectsRepo();
    service = new EpisodesService(episodesRepo, projectsRepo);
  });

  describe('create', () => {
    it('creates an episode in a valid project', async () => {
      const result = await service.create(
        'proj-1',
        { title: 'Episode 1', desc: 'First episode', order: 1, status: 'draft' },
        'user-1',
      );

      expect(projectsRepo.findById).toHaveBeenCalledWith('proj-1', 'user-1');
      expect(episodesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: 'proj-1',
          title: 'Episode 1',
          order: 1,
        }),
      );
      expect(result.title).toBe('Episode 1');
    });

    it('throws NotFoundException for non-existent project', async () => {
      projectsRepo.findById.mockResolvedValue(null);

      await expect(
        service.create('missing', { title: 'Ep 1', order: 0, status: 'draft' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('uses default order when not provided', async () => {
      await service.create('proj-1', { title: 'Episode 1', order: 0, status: 'draft' }, 'user-1');

      expect(episodesRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({ order: 0 }),
      );
    });
  });

  describe('list', () => {
    it('returns episodes for a valid project', async () => {
      const mockEpisodes = [
        { id: 'ep-1', title: 'Episode 1' },
        { id: 'ep-2', title: 'Episode 2' },
      ];
      episodesRepo.listForProject.mockResolvedValue(mockEpisodes as any);

      const result = await service.list('proj-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(episodesRepo.listForProject).toHaveBeenCalledWith('proj-1');
    });

    it('throws NotFoundException for non-existent project', async () => {
      projectsRepo.findById.mockResolvedValue(null);

      await expect(service.list('missing', 'user-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('update', () => {
    it('updates an existing episode', async () => {
      episodesRepo.findByIdInProject.mockResolvedValue({
        id: 'ep-1',
        project_id: 'proj-1',
      } as any);

      const result = await service.update(
        'proj-1',
        'ep-1',
        { title: 'Updated Title', order: 5 },
        'user-1',
      );

      expect(episodesRepo.update).toHaveBeenCalledWith(
        'ep-1',
        expect.objectContaining({
          title: 'Updated Title',
          order_index: 5,
        }),
      );
    });

    it('throws NotFoundException for non-existent episode', async () => {
      episodesRepo.findByIdInProject.mockResolvedValue(null);

      await expect(
        service.update('proj-1', 'missing', { title: 'X' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('soft-deletes an existing episode', async () => {
      episodesRepo.findByIdInProject.mockResolvedValue({
        id: 'ep-1',
        project_id: 'proj-1',
      } as any);

      await service.remove('proj-1', 'ep-1', 'user-1');

      expect(episodesRepo.softDelete).toHaveBeenCalledWith('ep-1');
    });

    it('throws NotFoundException for non-existent episode', async () => {
      episodesRepo.findByIdInProject.mockResolvedValue(null);

      await expect(
        service.remove('proj-1', 'missing', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
