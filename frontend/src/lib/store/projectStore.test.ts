import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useProjectStore } from './project';
import type { Asset, Storyboard, Episode, CanvasMetadata } from '@/types';

// Mock logger
vi.mock('@/lib/utils/logger', () => ({
  logger: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), log: vi.fn(), namespace: () => ({ debug: vi.fn(), log: vi.fn(), warn: vi.fn(), error: vi.fn() }) },
}));

const makeAsset = (overrides: Partial<Asset> = {}): Asset => ({
  id: 'asset-1',
  type: 'character',
  name: 'Test Character',
  desc: '',
  tags: [],
  ...overrides,
} as Asset);

const makeStoryboard = (overrides: Partial<Storyboard> = {}): Storyboard => ({
  id: 'sb-1',
  episodeId: 'ep-1',
  order: 0,
  shot: 'Shot 1',
  desc: '',
  duration: '3s',
  type: 'normal',
  sceneId: undefined,
  characterIds: [],
  propIds: [],
  ...overrides,
});

const makeEpisode = (overrides: Partial<Episode> = {}): Episode => ({
  id: 'ep-1',
  title: 'Episode 1',
  order: 0,
  status: 'draft',
  ...overrides,
});

const makeCanvasMetadata = (overrides: Partial<CanvasMetadata> = {}): CanvasMetadata => ({
  id: 'cm-1',
  projectId: 'proj-1',
  canvasType: 'asset',
  relatedEntityType: 'asset',
  relatedEntityId: 'asset-1',
  name: 'Canvas 1',
  orderIndex: 0,
  isPinned: false,
  tags: [],
  nodeCount: 0,
  accessCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  ...overrides,
});

describe('useProjectStore', () => {
  beforeEach(() => {
    useProjectStore.setState({
      id: null,
      name: '',
      description: '',
      type: 'canvas',
      status: 'active',
      created_at: null,
      updated_at: null,
      resolution: null,
      ratio: null,
      styleId: null,
      styleParams: null,
      assets: [],
      storyboards: [],
      episodes: [],
      generalCanvases: [],
      canvasMetadata: [],
      activeModule: 'overview',
      selectedStoryboardId: null,
      selectedAssetId: null,
      selectedCharacterId: null,
      activeEpisodeId: null,
      hasParsedStoryboard: false,
      isCreatingShot: false,
      creatingAssetType: null,
    });
  });

  describe('Asset CRUD', () => {
    it('adds an asset', () => {
      const asset = makeAsset();
      useProjectStore.getState().addAsset(asset);
      expect(useProjectStore.getState().assets).toHaveLength(1);
      expect(useProjectStore.getState().assets[0].id).toBe('asset-1');
    });

    it('adds multiple assets, deduplicating by id', () => {
      const a1 = makeAsset({ id: 'a1' });
      const a2 = makeAsset({ id: 'a2' });
      useProjectStore.getState().addAssets([a1, a2]);
      // Adding again should not duplicate
      useProjectStore.getState().addAssets([a1]);
      expect(useProjectStore.getState().assets).toHaveLength(2);
    });

    it('updates an asset by id', () => {
      useProjectStore.getState().addAsset(makeAsset());
      useProjectStore.getState().updateAsset('asset-1', { name: 'Updated' });
      expect(useProjectStore.getState().assets[0].name).toBe('Updated');
    });

    it('deletes an asset and clears selection', () => {
      useProjectStore.getState().addAsset(makeAsset());
      useProjectStore.setState({ selectedAssetId: 'asset-1' });

      useProjectStore.getState().deleteAsset('asset-1');

      const state = useProjectStore.getState();
      expect(state.assets).toHaveLength(0);
      expect(state.selectedAssetId).toBeNull();
    });

    it('cascades asset deletion to storyboard references', () => {
      useProjectStore.getState().addAsset(makeAsset({ id: 'scene-1', type: 'scene' } as Partial<Asset>));
      useProjectStore.getState().addStoryboard(makeStoryboard({
        sceneId: 'scene-1',
        characterIds: ['scene-1'],
        propIds: ['scene-1'],
      }));

      useProjectStore.getState().deleteAsset('scene-1');

      const sb = useProjectStore.getState().storyboards[0];
      expect(sb.sceneId).toBe('');
      expect(sb.characterIds).not.toContain('scene-1');
      expect(sb.propIds).not.toContain('scene-1');
    });

    it('cascades asset deletion to canvas metadata', () => {
      useProjectStore.getState().addAsset(makeAsset());
      useProjectStore.getState().addCanvasMetadata(makeCanvasMetadata({
        canvasType: 'asset',
        relatedEntityId: 'asset-1',
      }));

      useProjectStore.getState().deleteAsset('asset-1');

      expect(useProjectStore.getState().canvasMetadata).toHaveLength(0);
    });

    it('clears selectedCharacterId when that character is deleted', () => {
      useProjectStore.getState().addAsset(makeAsset({ id: 'char-1', type: 'character' } as Partial<Asset>));
      useProjectStore.setState({ selectedCharacterId: 'char-1' });

      useProjectStore.getState().deleteAsset('char-1');

      expect(useProjectStore.getState().selectedCharacterId).toBeNull();
    });
  });

  describe('Storyboard CRUD', () => {
    it('adds and deletes a storyboard', () => {
      useProjectStore.getState().addStoryboard(makeStoryboard());
      expect(useProjectStore.getState().storyboards).toHaveLength(1);

      useProjectStore.setState({ selectedStoryboardId: 'sb-1' });
      useProjectStore.getState().deleteStoryboard('sb-1');

      const state = useProjectStore.getState();
      expect(state.storyboards).toHaveLength(0);
      expect(state.selectedStoryboardId).toBeNull();
    });

    it('cascades storyboard deletion to canvas metadata', () => {
      useProjectStore.getState().addStoryboard(makeStoryboard());
      useProjectStore.getState().addCanvasMetadata(makeCanvasMetadata({
        id: 'cm-sb',
        canvasType: 'storyboard',
        relatedEntityType: 'storyboard',
        relatedEntityId: 'sb-1',
      }));

      useProjectStore.getState().deleteStoryboard('sb-1');

      expect(useProjectStore.getState().canvasMetadata).toHaveLength(0);
    });

    it('updates a storyboard by id', () => {
      useProjectStore.getState().addStoryboard(makeStoryboard());
      useProjectStore.getState().updateStoryboard('sb-1', { shot: 'Updated Shot' });
      expect(useProjectStore.getState().storyboards[0].shot).toBe('Updated Shot');
    });
  });

  describe('Episode CRUD with cascade', () => {
    it('deletes episode and cascades to storyboards', () => {
      useProjectStore.getState().addEpisode(makeEpisode());
      useProjectStore.getState().addStoryboard(makeStoryboard({ id: 'sb-1', episodeId: 'ep-1' }));
      useProjectStore.getState().addStoryboard(makeStoryboard({ id: 'sb-2', episodeId: 'ep-1' }));
      useProjectStore.getState().addCanvasMetadata(makeCanvasMetadata({
        id: 'cm-sb1',
        canvasType: 'storyboard',
        relatedEntityType: 'storyboard',
        relatedEntityId: 'sb-1',
      }));

      useProjectStore.getState().deleteEpisode('ep-1');

      const state = useProjectStore.getState();
      expect(state.episodes).toHaveLength(0);
      expect(state.storyboards).toHaveLength(0);
      expect(state.canvasMetadata).toHaveLength(0);
    });

    it('resets activeEpisodeId when active episode is deleted', () => {
      useProjectStore.getState().addEpisode(makeEpisode({ id: 'ep-1' }));
      useProjectStore.getState().addEpisode(makeEpisode({ id: 'ep-2' }));
      useProjectStore.setState({ activeEpisodeId: 'ep-1' });

      useProjectStore.getState().deleteEpisode('ep-1');

      // Should fallback to first remaining episode
      expect(useProjectStore.getState().activeEpisodeId).toBe('ep-2');
    });

    it('sets activeEpisodeId to null when last episode is deleted', () => {
      useProjectStore.getState().addEpisode(makeEpisode());
      useProjectStore.setState({ activeEpisodeId: 'ep-1' });

      useProjectStore.getState().deleteEpisode('ep-1');

      expect(useProjectStore.getState().activeEpisodeId).toBeNull();
    });
  });

  describe('Canvas Metadata', () => {
    it('adds and updates canvas metadata', () => {
      useProjectStore.getState().addCanvasMetadata(makeCanvasMetadata());
      expect(useProjectStore.getState().canvasMetadata).toHaveLength(1);

      useProjectStore.getState().updateCanvasMetadata('cm-1', { name: 'Updated Canvas' });
      expect(useProjectStore.getState().canvasMetadata[0].name).toBe('Updated Canvas');
    });

    it('deletes canvas metadata by id', () => {
      useProjectStore.getState().addCanvasMetadata(makeCanvasMetadata());
      useProjectStore.getState().deleteCanvasMetadata('cm-1');
      expect(useProjectStore.getState().canvasMetadata).toHaveLength(0);
    });
  });

  describe('setProject', () => {
    it('sets project data from API response', () => {
      useProjectStore.getState().setProject({
        id: 'proj-1',
        name: 'My Project',
        description: 'A test project',
        type: 'comic',
        status: 'active',
        created_at: '2024-01-01',
        updated_at: '2024-01-02',
        assets: [makeAsset()],
        episodes: [makeEpisode()],
        storyboards: [makeStoryboard()],
        generalCanvases: [],
      } as any);

      const state = useProjectStore.getState();
      expect(state.id).toBe('proj-1');
      expect(state.name).toBe('My Project');
      expect(state.assets).toHaveLength(1);
      expect(state.episodes).toHaveLength(1);
    });
  });

  describe('Selectors', () => {
    it('selectScenes filters by type', async () => {
      const { selectScenes } = await import('./project');
      useProjectStore.getState().addAsset(makeAsset({ id: 's1', type: 'scene' } as Partial<Asset>));
      useProjectStore.getState().addAsset(makeAsset({ id: 'c1', type: 'character' } as Partial<Asset>));

      const scenes = selectScenes(useProjectStore.getState());
      expect(scenes).toHaveLength(1);
      expect(scenes[0].id).toBe('s1');
    });

    it('selectCharacters filters by type', async () => {
      const { selectCharacters } = await import('./project');
      useProjectStore.getState().addAsset(makeAsset({ id: 'c1', type: 'character' } as Partial<Asset>));
      useProjectStore.getState().addAsset(makeAsset({ id: 'c2', type: 'character' } as Partial<Asset>));
      useProjectStore.getState().addAsset(makeAsset({ id: 's1', type: 'scene' } as Partial<Asset>));

      expect(selectCharacters(useProjectStore.getState())).toHaveLength(2);
    });
  });
});
