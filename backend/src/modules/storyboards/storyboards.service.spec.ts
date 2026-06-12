import { NotFoundException } from '@nestjs/common';
import { StoryboardsService } from './storyboards.service';
import { StoryboardsRepository } from './storyboards.repository';
import { ProjectsRepository } from '../projects/projects.repository';
import { EpisodesRepository } from '../episodes/episodes.repository';

// Mock repositories
function createMockStoryboardsRepo(): jest.Mocked<StoryboardsRepository> {
  return {
    create: jest.fn().mockImplementation(async (args) => ({
      id: `sb-${Date.now()}`,
      project_id: args.projectId,
      episode_id: args.episodeId,
      ...args.data,
      deleted_at: null,
    })),
    listForProject: jest.fn().mockResolvedValue([]),
    listForEpisode: jest.fn().mockResolvedValue([]),
    findByIdInProject: jest.fn().mockResolvedValue(null),
    update: jest.fn().mockImplementation(async (id, data) => ({ id, ...data })),
    softDelete: jest.fn().mockResolvedValue(undefined),
  } as unknown as jest.Mocked<StoryboardsRepository>;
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

function createMockEpisodesRepo(): jest.Mocked<EpisodesRepository> {
  return {
    findByIdInProject: jest.fn().mockResolvedValue({ id: 'ep-1', project_id: 'proj-1' }),
    create: jest.fn(),
    listForProject: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
  } as unknown as jest.Mocked<EpisodesRepository>;
}

describe('StoryboardsService', () => {
  let service: StoryboardsService;
  let storyboardsRepo: jest.Mocked<StoryboardsRepository>;
  let projectsRepo: jest.Mocked<ProjectsRepository>;
  let episodesRepo: jest.Mocked<EpisodesRepository>;

  beforeEach(() => {
    storyboardsRepo = createMockStoryboardsRepo();
    projectsRepo = createMockProjectsRepo();
    episodesRepo = createMockEpisodesRepo();
    service = new StoryboardsService(storyboardsRepo, projectsRepo, episodesRepo);
  });

  describe('create', () => {
    it('creates a storyboard with valid project and episode', async () => {
      const dto = {
        episode_id: 'ep-1',
        order_index: 1,
        shot: 'Wide shot',
        desc: 'A beautiful landscape',
        duration: '5s',
        type: 'image',
        character_ids: [],
        prop_ids: [],
        image_urls: [],
        video_urls: [],
        generations: [],
      };

      const result = await service.create('proj-1', dto as any, 'user-1');

      expect(projectsRepo.findById).toHaveBeenCalledWith('proj-1', 'user-1');
      expect(episodesRepo.findByIdInProject).toHaveBeenCalledWith('ep-1', 'proj-1');
      expect(storyboardsRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          projectId: 'proj-1',
          episodeId: 'ep-1',
        }),
      );
    });

    it('throws NotFoundException for non-existent project', async () => {
      projectsRepo.findById.mockResolvedValue(null);

      await expect(
        service.create('missing', { episode_id: 'ep-1', order_index: 1, shot: 'X', desc: 'X', duration: '1s', character_ids: [], prop_ids: [], image_urls: [], video_urls: [], generations: [] } as any, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException for episode not in project', async () => {
      episodesRepo.findByIdInProject.mockResolvedValue(null);

      await expect(
        service.create('proj-1', { episode_id: 'wrong-ep', order_index: 1, shot: 'X', desc: 'X', duration: '1s', character_ids: [], prop_ids: [], image_urls: [], video_urls: [], generations: [] } as any, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('listForProject', () => {
    it('returns storyboards for a project', async () => {
      const mockStoryboards = [
        { id: 'sb-1', shot: 'Shot 1' },
        { id: 'sb-2', shot: 'Shot 2' },
      ];
      storyboardsRepo.listForProject.mockResolvedValue(mockStoryboards as any);

      const result = await service.listForProject('proj-1', 'user-1');

      expect(result).toHaveLength(2);
      expect(storyboardsRepo.listForProject).toHaveBeenCalledWith('proj-1');
    });
  });

  describe('listForEpisode', () => {
    it('returns storyboards for a specific episode', async () => {
      const mockStoryboards = [{ id: 'sb-1', episode_id: 'ep-1' }];
      storyboardsRepo.listForEpisode.mockResolvedValue(mockStoryboards as any);

      const result = await service.listForEpisode('proj-1', 'ep-1', 'user-1');

      expect(result).toHaveLength(1);
      expect(storyboardsRepo.listForEpisode).toHaveBeenCalledWith('ep-1');
    });
  });

  describe('update', () => {
    it('updates an existing storyboard', async () => {
      storyboardsRepo.findByIdInProject.mockResolvedValue({
        id: 'sb-1',
        project_id: 'proj-1',
      } as any);

      await service.update(
        'proj-1',
        'sb-1',
        { shot: 'Close-up', desc: 'Updated description' },
        'user-1',
      );

      expect(storyboardsRepo.update).toHaveBeenCalledWith(
        'sb-1',
        expect.objectContaining({
          shot: 'Close-up',
          desc: 'Updated description',
        }),
      );
    });

    it('throws NotFoundException for non-existent storyboard', async () => {
      storyboardsRepo.findByIdInProject.mockResolvedValue(null);

      await expect(
        service.update('proj-1', 'missing', { shot: 'X' }, 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('soft-deletes an existing storyboard', async () => {
      storyboardsRepo.findByIdInProject.mockResolvedValue({
        id: 'sb-1',
        project_id: 'proj-1',
      } as any);

      await service.remove('proj-1', 'sb-1', 'user-1');

      expect(storyboardsRepo.softDelete).toHaveBeenCalledWith('sb-1');
    });

    it('throws NotFoundException for non-existent storyboard', async () => {
      storyboardsRepo.findByIdInProject.mockResolvedValue(null);

      await expect(
        service.remove('proj-1', 'missing', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
