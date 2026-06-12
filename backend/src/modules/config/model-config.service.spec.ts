import * as fs from 'fs';
import { ModelConfigService } from './model-config.service';

// Mock fs module
jest.mock('fs');
const mockFs = jest.mocked(fs);

// ── Helpers ──────────────────────────────────────────────────────────────

function setupFsMocks(overrides: Record<string, string> = {}) {
  const defaultProviderJson = JSON.stringify({
    id: 'test-provider',
    name: 'Test Provider',
    description: 'A test provider',
    helpUrl: 'https://example.com',
    fields: [{ name: 'api_key', label: 'API Key', placeholder: 'sk-...', required: true, type: 'password' }],
  });

  const defaultImageJson = JSON.stringify({
    'test-image': {
      name: 'Test Image',
      args: ['test-image'],
      capabilities: { supportsRefImage: false },
      variants: { t2i: 'test-image-turbo' },
      resolutions: { '1K': { '16:9': '1536*864' } },
      counts: { min: 1, max: 4 },
      enabled: true,
    },
  });

  const defaultVideoJson = JSON.stringify({
    'test-video': {
      name: 'Test Video',
      args: ['test-video'],
      capabilities: {},
      enabled: true,
    },
  });

  const defaultJson = JSON.stringify({
    image: 'test-image',
    video: 'test-video',
  });

  const files: Record<string, string> = {
    '/cwd/src/config/services/test-provider/provider.json': defaultProviderJson,
    '/cwd/src/config/services/test-provider/image.json': defaultImageJson,
    '/cwd/src/config/services/test-provider/video.json': defaultVideoJson,
    '/cwd/src/config/services/default.json': defaultJson,
    ...overrides,
  };

  mockFs.existsSync.mockImplementation((p) => {
    const path = typeof p === 'string' ? p : p.toString();
    return path in files || path === '/cwd/src/config/services' || path === '/cwd/src/config/services/test-provider';
  });

  mockFs.readdirSync.mockImplementation(((p: any, opts?: any) => {
    const path = typeof p === 'string' ? p : p.toString();
    if (path === '/cwd/src/config/services') {
      if (opts?.withFileTypes) {
        return [{ name: 'test-provider', isDirectory: () => true }] as any;
      }
      return ['test-provider', 'default.json'] as any;
    }
    if (path === '/cwd/src/config/services/test-provider') {
      return ['provider.json', 'image.json', 'video.json'] as any;
    }
    return [] as any;
  }) as any);

  mockFs.readFileSync.mockImplementation(((p: any, _enc?: any) => {
    const path = typeof p === 'string' ? p : p.toString();
    if (path in files) return files[path];
    throw new Error(`ENOENT: ${path}`);
  }) as any);
}

// ── Tests ────────────────────────────────────────────────────────────────

describe('ModelConfigService', () => {
  let service: ModelConfigService;
  const originalCwd = process.cwd;

  beforeEach(() => {
    jest.clearAllMocks();
    process.cwd = jest.fn().mockReturnValue('/cwd');
    setupFsMocks();
    service = new ModelConfigService();
  });

  afterEach(() => {
    process.cwd = originalCwd;
  });

  // ═══ load ═══════════════════════════════════════════════════════════════

  describe('load', () => {
    it('loads providers and models from JSON files', () => {
      service.load();

      const providers = service.listProviders();
      expect(providers).toHaveLength(1);
      expect(providers[0].id).toBe('test-provider');
      expect(providers[0].name).toBe('Test Provider');
      expect(providers[0].models).toBe(2); // image + video
    });

    it('loads model configs with composite ids', () => {
      service.load();

      const config = service.getConfig('test-provider/test-image');
      expect(config).not.toBeNull();
      expect(config!.name).toBe('Test Image');
      expect(config!.provider).toBe('test-provider');
      expect(config!.type).toBe('image');
      expect(config!.capabilities.supportsRefImage).toBe(false);
    });

    it('builds defaults from default.json', () => {
      service.load();

      expect(service.getDefault('image')).toBe('test-provider/test-image');
      expect(service.getDefault('video')).toBe('test-provider/test-video');
    });

    it('resolves short model keys in default.json', () => {
      // default.json uses short name "test-image" instead of composite
      setupFsMocks({
        '/cwd/src/config/services/default.json': JSON.stringify({ image: 'test-image' }),
      });
      service.load();

      expect(service.getDefault('image')).toBe('test-provider/test-image');
    });

    it('handles missing services directory gracefully', () => {
      mockFs.existsSync.mockReturnValue(false);

      service.load();

      expect(service.listProviders()).toHaveLength(0);
    });
  });

  // ═══ listModels ═════════════════════════════════════════════════════════

  describe('listModels', () => {
    it('groups models by type with is_default flag', () => {
      service.load();

      const models = service.listModels();

      expect(models.image['test-provider/test-image']).toBeDefined();
      expect(models.image['test-provider/test-image'].is_default).toBe(true);
      expect(models.video['test-provider/test-video']).toBeDefined();
      expect(models.video['test-provider/test-video'].is_default).toBe(true);
      expect(models.audio).toEqual({});
    });
  });

  // ═══ getConfig ══════════════════════════════════════════════════════════

  describe('getConfig', () => {
    it('finds model by composite id', () => {
      service.load();

      const config = service.getConfig('test-provider/test-image');

      expect(config).not.toBeNull();
      expect(config!.id).toBe('test-provider/test-image');
    });

    it('finds model by short key', () => {
      service.load();

      const config = service.getConfig('test-image');

      expect(config).not.toBeNull();
      expect(config!.id).toBe('test-provider/test-image');
    });

    it('returns null for unknown model', () => {
      service.load();

      const config = service.getConfig('unknown/model');

      expect(config).toBeNull();
    });
  });

  // ═══ getDefaults ════════════════════════════════════════════════════════

  describe('getDefaults', () => {
    it('returns all defaults with config', () => {
      service.load();

      const defaults = service.getDefaults();

      expect(defaults.image).toBeDefined();
      expect(defaults.image.id).toBe('test-provider/test-image');
      expect(defaults.image.config.name).toBe('Test Image');
      expect(defaults.video).toBeDefined();
      expect(defaults.video.id).toBe('test-provider/test-video');
    });
  });

  // ═══ edge cases ═════════════════════════════════════════════════════════

  describe('edge cases', () => {
    it('handles malformed JSON gracefully', () => {
      mockFs.readFileSync.mockImplementation(((p: any) => {
        const path = typeof p === 'string' ? p : p.toString();
        if (path.includes('provider.json')) return '{"id":"bad"';
        return '{}';
      }) as any);

      // Should not throw
      service.load();

      expect(service.listProviders()).toHaveLength(0);
    });

    it('handles provider.json with missing fields', () => {
      setupFsMocks({
        '/cwd/src/config/services/test-provider/provider.json': JSON.stringify({
          id: 'test-provider',
          name: 'Test',
        }),
      });

      service.load();

      const providers = service.listProviders();
      expect(providers).toHaveLength(1);
      expect(providers[0].description).toBe('');
      expect(providers[0].helpUrl).toBeNull();
      expect(providers[0].fields).toEqual([]);
    });
  });
});
