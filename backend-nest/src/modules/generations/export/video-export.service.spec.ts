import { VideoExportService } from './video-export.service';

describe('VideoExportService', () => {
  let service: VideoExportService;
  let prismaMock: {
    projects: { findUnique: jest.Mock };
  };

  beforeEach(() => {
    prismaMock = {
      projects: {
        findUnique: jest.fn(),
      },
    };
    // Inject the mock as PrismaService (extends PrismaClient)
    service = new VideoExportService(prismaMock as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('exportProject', () => {
    it('throws when project is not found', async () => {
      await expect(service.exportProject('nonexistent-id')).rejects.toThrow(
        /not found/,
      );
    });

    it('throws when project has no storyboards', async () => {
      prismaMock.projects.findUnique.mockResolvedValueOnce({
        id: 'test-project',
        storyboards: [],
      });

      await expect(service.exportProject('test-project')).rejects.toThrow(
        /No storyboards/,
      );
    });

    it('throws when storyboards have no visual content', async () => {
      prismaMock.projects.findUnique.mockResolvedValueOnce({
        id: 'test-project',
        storyboards: [
          { id: 'sb1', video_urls: null, image_urls: null, audio_url: null, duration: '5s' },
        ],
      });

      await expect(service.exportProject('test-project')).rejects.toThrow(
        /No valid visual content/,
      );
    });
  });

  describe('resolvePath (internal)', () => {
    it('resolves /uploads paths relative to cwd', () => {
      const result = (service as any).resolvePath('/uploads/images/test.png');
      expect(result).toContain('uploads/images/test.png');
    });

    it('resolves /files paths relative to LOCAL_STORAGE_DIR', () => {
      const result = (service as any).resolvePath('/files/images/test.png');
      expect(result).toContain('images/test.png');
    });

    it('passes through absolute URLs as-is', () => {
      const result = (service as any).resolvePath('https://cdn.example.com/test.png');
      expect(result).toBe('https://cdn.example.com/test.png');
    });
  });

  describe('buildSegmentCmd (internal)', () => {
    it('builds correct ffmpeg args for image segment', () => {
      const cmd = (service as any).buildSegmentCmd(
        { visual: '/tmp/test.png', audio: null, isVideo: false, duration: 5.0 },
        '/tmp/output.ts',
      );
      expect(cmd).toContain('-y');
      expect(cmd).toContain('-loop');
      expect(cmd).toContain('1');
      expect(cmd).toContain('/tmp/test.png');
      expect(cmd).toContain('anullsrc=channel_layout=stereo:sample_rate=44100');
      expect(cmd).toContain('-t');
      expect(cmd).toContain('5');
      expect(cmd).toContain('libx264');
      expect(cmd).toContain('/tmp/output.ts');
    });

    it('builds correct ffmpeg args for video segment with audio', () => {
      const cmd = (service as any).buildSegmentCmd(
        { visual: '/tmp/test.mp4', audio: '/tmp/audio.mp3', isVideo: true, duration: 5.0 },
        '/tmp/output.ts',
      );
      expect(cmd).toContain('-y');
      expect(cmd).toContain('/tmp/test.mp4');
      expect(cmd).toContain('/tmp/audio.mp3');
      // Should NOT have -loop for video
      expect(cmd).not.toContain('-loop');
      // Should NOT have -t for video
      expect(cmd.indexOf('-t')).toBe(-1);
      expect(cmd).toContain('mpegts');
    });
  });
});
