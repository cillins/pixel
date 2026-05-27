import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useModelStore } from './modelStore';

// Mock the API service
vi.mock('@/lib/api', () => ({
  DefaultService: {
    getDefaults: vi.fn(),
    getProviders: vi.fn(),
  },
}));

// Mock logger
vi.mock('@/lib/utils/logger', () => ({
  logger: {
    debug: vi.fn(), warn: vi.fn(), error: vi.fn(), log: vi.fn(),
    namespace: () => ({ debug: vi.fn(), log: vi.fn(), warn: vi.fn(), error: vi.fn() }),
  },
}));

// Mock @lobehub/icons to avoid icon rendering issues
vi.mock('@lobehub/icons', () => {
  const stub = { default: 'IconStub' };
  return {
    Doubao: stub, Qwen: stub, ModelScope: stub, OpenAI: stub, Midjourney: stub,
    Kling: stub, Minimax: stub, Flux: stub, Runway: stub, Vidu: stub,
    Jimeng: stub, Moonshot: stub, AlibabaCloud: stub, Anthropic: stub, Gemini: stub,
  };
});

import { DefaultService } from '@/lib/api';

const makeModelConfig = (overrides: Partial<any> = {}) => ({
  id: 'test-model',
  name: 'Test Model',
  type: 'image' as const,
  provider: 'dashscope',
  is_default: false,
  enabled: true,
  capabilities: {},
  ...overrides,
});

describe('useModelStore', () => {
  beforeEach(() => {
    useModelStore.setState({
      imageModels: {},
      videoModels: {},
      llmModels: {},
      audioModels: {},
      lyricsModels: {},
      musicModels: {},
      defaults: { image: null, video: null, llm: null, audio: null, lyrics: null, music: null },
      providers: [],
      isLoading: false,
      error: null,
    });
    vi.clearAllMocks();
  });

  describe('setModels', () => {
    it('processes and stores models by type', () => {
      useModelStore.getState().setModels({
        image: { 'dashscope/model-a': makeModelConfig({ id: 'dashscope/model-a' }) },
        video: { 'kling/model-b': makeModelConfig({ id: 'kling/model-b', type: 'video', provider: 'kling' }) },
        llm: {},
        audio: {},
        lyrics: {},
        music: {},
      });

      expect(Object.keys(useModelStore.getState().imageModels)).toHaveLength(1);
      expect(Object.keys(useModelStore.getState().videoModels)).toHaveLength(1);
      expect(useModelStore.getState().isLoading).toBe(false);
    });

    it('filters out disabled models', () => {
      useModelStore.getState().setModels({
        image: {
          'enabled-model': makeModelConfig({ id: 'enabled-model', enabled: true }),
          'disabled-model': makeModelConfig({ id: 'disabled-model', enabled: false }),
        },
        video: {}, llm: {}, audio: {}, lyrics: {}, music: {},
      });

      expect(Object.keys(useModelStore.getState().imageModels)).toHaveLength(1);
      expect(useModelStore.getState().imageModels['enabled-model']).toBeDefined();
      expect(useModelStore.getState().imageModels['disabled-model']).toBeUndefined();
    });

    it('assigns icon based on provider', () => {
      useModelStore.getState().setModels({
        image: { 'm1': makeModelConfig({ id: 'm1', provider: 'openai' }) },
        video: {}, llm: {}, audio: {}, lyrics: {}, music: {},
      });

      expect(useModelStore.getState().imageModels['m1'].icon).toBeDefined();
    });
  });

  describe('getDefaultModelId', () => {
    it('returns model marked as is_default (priority 1)', () => {
      useModelStore.setState({
        imageModels: {
          'model-a': makeModelConfig({ id: 'model-a', is_default: false }),
          'model-b': makeModelConfig({ id: 'model-b', is_default: true }),
        },
      });

      expect(useModelStore.getState().getDefaultModelId('image')).toBe('model-b');
    });

    it('falls back to system default when no model is marked (priority 2)', () => {
      useModelStore.setState({
        imageModels: {
          'model-a': makeModelConfig({ id: 'model-a', is_default: false }),
          'sys-default': makeModelConfig({ id: 'sys-default', is_default: false }),
        },
        defaults: { image: 'sys-default', video: null, llm: null, audio: null, lyrics: null, music: null },
      });

      expect(useModelStore.getState().getDefaultModelId('image')).toBe('sys-default');
    });

    it('falls back to hardcoded default when system default is not in models (priority 3)', () => {
      useModelStore.setState({
        imageModels: {
          'some-model': makeModelConfig({ id: 'some-model', is_default: false }),
        },
        defaults: { image: 'nonexistent-default', video: null, llm: null, audio: null, lyrics: null, music: null },
      });

      // Should return hardcoded default for image
      expect(useModelStore.getState().getDefaultModelId('image')).toBe('dashscope-z-image');
    });

    it('returns hardcoded fallback when no models exist', () => {
      expect(useModelStore.getState().getDefaultModelId('video')).toBe('dashscope-wan2.6-video');
      expect(useModelStore.getState().getDefaultModelId('llm')).toBe('dashscope-qwen-plus');
      expect(useModelStore.getState().getDefaultModelId('audio')).toBe('volcengine-doubao-tts');
    });

    it('resolves correct model type for each category', () => {
      useModelStore.setState({
        videoModels: {
          'vid-default': makeModelConfig({ id: 'vid-default', type: 'video', is_default: true }),
        },
        llmModels: {
          'llm-default': makeModelConfig({ id: 'llm-default', type: 'llm', is_default: true }),
        },
      });

      expect(useModelStore.getState().getDefaultModelId('video')).toBe('vid-default');
      expect(useModelStore.getState().getDefaultModelId('llm')).toBe('llm-default');
    });
  });

  describe('fetchDefaults', () => {
    it('fetches and stores default model IDs', async () => {
      (DefaultService.getDefaults as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: { image: 'img-default', video: 'vid-default', llm: null },
      });

      await useModelStore.getState().fetchDefaults();

      const defaults = useModelStore.getState().defaults;
      expect(defaults.image).toBe('img-default');
      expect(defaults.video).toBe('vid-default');
      expect(defaults.llm).toBeNull();
    });

    it('handles API error gracefully', async () => {
      (DefaultService.getDefaults as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('Network error'));

      await useModelStore.getState().fetchDefaults();

      // Should not throw, defaults remain unchanged
      expect(useModelStore.getState().defaults.image).toBeNull();
    });
  });

  describe('fetchProviders', () => {
    it('fetches and caches providers', async () => {
      (DefaultService.getProviders as ReturnType<typeof vi.fn>).mockResolvedValue({
        data: { providers: [{ id: 'dashscope' }, { id: 'kling' }] },
      });

      await useModelStore.getState().fetchProviders();

      expect(useModelStore.getState().providers).toHaveLength(2);
    });

    it('skips fetch if providers already cached', async () => {
      useModelStore.setState({ providers: [{ id: 'cached' }] });

      await useModelStore.getState().fetchProviders();

      expect(DefaultService.getProviders).not.toHaveBeenCalled();
    });
  });
});
