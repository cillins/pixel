import { NotFoundException } from '@nestjs/common';
import { GenerationsService } from './generations.service';
import { TasksService } from '../tasks/tasks.service';
import { ModelConfigService } from '../config/model-config.service';
import { VideoExportService } from './export/video-export.service';

// Mock dependencies
function createMockTasksService(): jest.Mocked<TasksService> {
  return {
    create: jest.fn().mockImplementation(async (dto) => ({
      id: `task-${Date.now()}`,
      type: dto.type,
      model: dto.model,
      status: 'pending',
      created_at: Date.now() / 1000,
    })),
    getById: jest.fn(),
    list: jest.fn(),
    stats: jest.fn(),
    cancel: jest.fn(),
  } as unknown as jest.Mocked<TasksService>;
}

function createMockModelConfigService(): jest.Mocked<ModelConfigService> {
  return {
    getConfig: jest.fn().mockImplementation((model) => ({
      type: model.includes('video') ? 'video' : model.includes('audio') ? 'audio' : 'image',
      provider: 'dashscope',
      resolutions: {},
    })),
    getDefault: jest.fn().mockReturnValue('dashscope/qwen-image'),
    listModels: jest.fn(),
  } as unknown as jest.Mocked<ModelConfigService>;
}

function createMockVideoExportService(): jest.Mocked<VideoExportService> {
  return {
    exportProject: jest.fn().mockResolvedValue({
      video_url: 'http://example.com/video.mp4',
      status: 'completed',
    }),
  } as unknown as jest.Mocked<VideoExportService>;
}

describe('GenerationsService', () => {
  let service: GenerationsService;
  let tasksService: jest.Mocked<TasksService>;
  let modelConfig: jest.Mocked<ModelConfigService>;

  beforeEach(() => {
    tasksService = createMockTasksService();
    modelConfig = createMockModelConfigService();
    service = new GenerationsService(
      tasksService,
      modelConfig,
      createMockVideoExportService(),
    );
    jest.clearAllMocks();
  });

  describe('submitImage', () => {
    it('submits an image generation task', async () => {
      const result = await service.submitImage(
        {
          model: 'dashscope/qwen-image',
          prompt: 'A beautiful sunset',
          n: 1,
        },
        'user-1',
      );

      expect(tasksService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'image',
          model: 'dashscope/qwen-image',
        }),
        'user-1',
      );
      expect(result.task_id).toBeDefined();
    });

    it('throws NotFoundException for unknown model', async () => {
      modelConfig.getConfig.mockReturnValue(null);

      await expect(
        service.submitImage(
          { model: 'unknown/model', prompt: 'test', n: 1 },
          'user-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws NotFoundException for wrong model type', async () => {
      modelConfig.getConfig.mockReturnValue({ type: 'video' } as any);

      await expect(
        service.submitImage(
          { model: 'dashscope/video-model', prompt: 'test', n: 1 },
          'user-1',
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('submitVideo', () => {
    it('submits a video generation task', async () => {
      const result = await service.submitVideo(
        {
          model: 'kling/video',
          prompt: 'A cat playing',
          n: 1,
          enableAudio: true,
          duration: 5,
        },
        'user-1',
      );

      expect(tasksService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'video',
          model: 'kling/video',
        }),
        'user-1',
      );
      expect(result.task_id).toBeDefined();
    });
  });

  describe('submitAudio', () => {
    it('submits an audio generation task', async () => {
      modelConfig.getConfig.mockReturnValue({ type: 'audio' } as any);

      const result = await service.submitAudio(
        {
          model: 'minimax/audio',
          text: 'Hello world',
        },
        'user-1',
      );

      expect(tasksService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'audio',
        }),
        'user-1',
      );
      expect(result.task_id).toBeDefined();
    });
  });

  describe('submitMusic', () => {
    it('submits a music generation task', async () => {
      modelConfig.getConfig.mockReturnValue({ type: 'music' } as any);

      const result = await service.submitMusic(
        {
          model: 'minimax/music',
          prompt: 'A happy song',
          mode: 'music',
          lyrics: 'La la la',
          lyricsMode: 'write_full_song',
          outputFormat: 'url',
          stream: false,
          aigcWatermark: false,
        },
        'user-1',
      );

      expect(tasksService.create).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'music',
        }),
        'user-1',
      );
    });
  });

  describe('upscale', () => {
    it('returns upscaled URL (v1 stub)', async () => {
      const result = await service.upscale({
        imageUrl: 'http://example.com/image.png',
        rate: 2,
      });

      expect(result.originalUrl).toBe('http://example.com/image.png');
      expect(result.upscaledUrl).toBe('http://example.com/image.png');
    });
  });

  describe('submitBatch', () => {
    it('submits multiple tasks', async () => {
      const result = await service.submitBatch(
        {
          items: [
            { type: 'image', model: 'dashscope/qwen-image', prompt: 'Image 1' },
            { type: 'image', model: 'dashscope/qwen-image', prompt: 'Image 2' },
          ],
        },
        'user-1',
      );

      expect(result.total).toBe(2);
      expect(result.created).toBe(2);
      expect(result.failed).toBe(0);
      expect(result.taskIds).toHaveLength(2);
    });

    it('handles partial failures', async () => {
      tasksService.create
        .mockResolvedValueOnce({ id: 'task-1' } as any)
        .mockRejectedValueOnce(new Error('Failed'));

      const result = await service.submitBatch(
        {
          items: [
            { type: 'image', model: 'dashscope/qwen-image', prompt: 'Image 1' },
            { type: 'image', model: 'dashscope/qwen-image', prompt: 'Image 2' },
          ],
        },
        'user-1',
      );

      expect(result.created).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.errors).toHaveLength(1);
    });
  });

  describe('exportProject', () => {
    it('exports project successfully', async () => {
      const result = await service.exportProject(
        'proj-1',
        { format: 'mp4' },
        'user-1',
      );

      expect(result.projectId).toBe('proj-1');
      expect(result.status).toBe('completed');
      expect(result.downloadUrl).toBeDefined();
    });

    it('returns FAILED status on export error', async () => {
      const videoExport = createMockVideoExportService();
      videoExport.exportProject.mockRejectedValue(new Error('Export failed'));
      service = new GenerationsService(tasksService, modelConfig, videoExport);

      const result = await service.exportProject(
        'proj-1',
        { format: 'mp4' },
        'user-1',
      );

      expect(result.status).toBe('FAILED');
      expect(result.downloadUrl).toBeNull();
    });
  });
});
