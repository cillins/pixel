/**
 * Auto Workflow Generator Hook
 * 
 * Automatically generates workflow nodes from assets and storyboards
 * when switching canvases in the right sidebar.
 */

import { useCallback } from 'react';
import { useReactFlow, Node, Edge } from '@xyflow/react';
import { Asset, Storyboard } from '@/types';
import { NodeType, NodeStatus, AppNodeData, AppNodeType } from '@/components/canvas/types/node';
import { findNonOverlappingPosition, LAYOUT_CONFIG } from '@/components/canvas/utils/layoutUtils';
import { logger } from '@/lib/utils/logger';

interface WorkflowResult {
  nodes: AppNodeType[];
  edges: Edge[];
}

const summarizeRelatedStoryboards = (asset: Asset, storyboards: Storyboard[] = []) => {
  const related = storyboards
    .filter((storyboard) => {
      if (storyboard.assetRefs?.some((ref) => ref.assetId === asset.id)) return true;
      if (asset.type === 'character') return storyboard.characterIds?.includes(asset.id);
      if (asset.type === 'scene') return storyboard.sceneId === asset.id;
      if (asset.type === 'prop') return storyboard.propIds?.includes(asset.id);
      return false;
    })
    .sort((a, b) => a.order - b.order)
    .slice(0, 8);

  const appearanceSummary = related
    .map((storyboard) => storyboard.desc)
    .filter(Boolean)
    .slice(0, 3)
    .join('\n');

  return {
    relatedStoryboards: related.map((storyboard) => ({
      id: storyboard.id,
      order: storyboard.order,
      shot: storyboard.shot,
      desc: storyboard.desc,
      location: storyboard.location,
      time: storyboard.time,
    })),
    appearanceSummary,
  };
};

const getStoryboardAssetRefs = (storyboard: Storyboard) => {
  const existing = Array.isArray(storyboard.assetRefs) ? storyboard.assetRefs : [];
  if (existing.length > 0) return existing;

  return [
    ...(storyboard.sceneId ? [{ assetId: storyboard.sceneId, type: 'scene' as const, role: 'location', weight: 1 }] : []),
    ...(storyboard.characterIds || []).map((assetId) => ({ assetId, type: 'character' as const, role: 'subject', weight: 1 })),
    ...(storyboard.propIds || []).map((assetId) => ({ assetId, type: 'prop' as const, role: 'key_prop', weight: 0.85 })),
  ];
};

const assetRefSortWeight: Record<string, number> = {
  scene: 0,
  character: 1,
  prop: 2,
  other: 3,
  audio: 4,
};

export function useAutoWorkflow() {
  const { getNodes, setNodes, setEdges, screenToFlowPosition } = useReactFlow();

  /**
   * Generate unique node ID
   */
  const generateNodeId = useCallback((prefix: string, id: string) => {
    return `auto-${prefix}-${id}-${Date.now()}`;
  }, []);

  /**
   * Create nodes from a single asset
   * Workflow: INFO_DISPLAY → IMAGE_GENERATOR (simplified, no prompt optimization)
   * Asset info already contains image_prompt, so we skip the prompt generator node
   * All nodes aligned horizontally (same Y position)
   */
  const createNodesFromAsset = useCallback((
    asset: Asset,
    startPosition: { x: number; y: number },
    storyboards: Storyboard[] = []
  ): WorkflowResult => {
    const nodes: AppNodeType[] = [];
    const edges: Edge[] = [];

    // Fixed grid layout - same as storyboard canvas
    const columnWidth = 500; // Match storyboard canvas spacing
    const baseY = startPosition.y; // All nodes at same Y (top-aligned)

    const assetTypeLabel = 
      asset.type === 'character' ? '角色' :
      asset.type === 'scene' ? '场景' :
      asset.type === 'prop' ? '道具' :
      asset.type === 'audio' ? '音频' : '资产';
    const storyboardContext = summarizeRelatedStoryboards(asset, storyboards);
    const enrichedAsset = {
      ...asset,
      relatedStoryboards: storyboardContext.relatedStoryboards,
      appearanceSummary: storyboardContext.appearanceSummary,
      appearance: (asset as any).appearance || storyboardContext.appearanceSummary,
      imagePrompt: (asset as any).imagePrompt || storyboardContext.appearanceSummary || asset.desc,
    };

    // 1. Create INFO_DISPLAY node (Asset description) - Column 0
    const infoNodeId = generateNodeId('asset-info', asset.id);

    nodes.push({
      id: infoNodeId,
      type: 'appNode',
      position: { x: startPosition.x, y: baseY },
      data: {
        title: `${assetTypeLabel}信息: ${asset.name}`,
        type: NodeType.INFO_DISPLAY,
        status: NodeStatus.SUCCESS,
        content: asset.desc || asset.name,
        assetInfo: {
          ...enrichedAsset,
          name: enrichedAsset.name,
          type: enrichedAsset.type,
          desc: enrichedAsset.desc,
          tags: enrichedAsset.tags,
          imageUrl: enrichedAsset.imageUrl,
          imageUrls: enrichedAsset.imageUrls,
          videoUrls: enrichedAsset.videoUrls,
          imagePrompt: (enrichedAsset as any).imagePrompt,
        },
      } as AppNodeData,
    });

    // 2. Create IMAGE_GENERATOR node - Column 1 (directly after info, no prompt optimization)
    const imageNodeId = generateNodeId('asset-image', asset.id);
    
    // Use imagePrompt from asset if available, otherwise fall back to desc
    const imagePrompt = (enrichedAsset as any).imagePrompt || enrichedAsset.desc || enrichedAsset.name;

    nodes.push({
      id: imageNodeId,
      type: 'appNode',
      position: { x: startPosition.x + columnWidth, y: baseY },
      data: {
        title: `${asset.name} 图片`,
        type: NodeType.IMAGE_GENERATOR,
        status: (asset.imageUrl || (asset.imageUrls && asset.imageUrls.length > 0)) 
          ? NodeStatus.SUCCESS 
          : NodeStatus.IDLE,
        image: asset.imageUrl || asset.imageUrls?.[0],
        images: asset.imageUrls,
        prompt: imagePrompt, // Use AI-generated image prompt
      } as AppNodeData,
    });

    // Connect info → image (direct connection, skip prompt optimization)
    edges.push({
      id: `e-${infoNodeId}-${imageNodeId}`,
      source: infoNodeId,
      target: imageNodeId,
      type: 'gradient',
    });

    // 3. Create VIDEO_GENERATOR node if asset has videos - Below image node
    if (asset.videoUrls && asset.videoUrls.length > 0) {
      const videoNodeId = generateNodeId('asset-video', asset.id);

      nodes.push({
        id: videoNodeId,
        type: 'appNode',
        position: { x: startPosition.x + columnWidth, y: baseY + 300 },
        data: {
          title: `${asset.name} 视频`,
          type: NodeType.VIDEO_GENERATOR,
          status: NodeStatus.SUCCESS,
          videoUri: asset.videoUrls[0],
          videoUris: asset.videoUrls,
          prompt: imagePrompt, // Use same prompt as image
        } as AppNodeData,
      });

      // Connect image → video
      edges.push({
        id: `e-${imageNodeId}-${videoNodeId}`,
        source: imageNodeId,
        target: videoNodeId,
        type: 'gradient',
      });
    }

    return { nodes, edges };
  }, [generateNodeId]);

  /**
   * Create simplified workflow from storyboard
   * Layout: Storyboard Info (left) → Asset Images (middle, from library) → Storyboard Image (right) → Storyboard Video (far right)
   * Uses fixed grid layout for clean alignment
   */
  const createWorkflowFromStoryboard = useCallback((
    storyboard: Storyboard,
    assets: Asset[],
    startPosition: { x: number; y: number }
  ): WorkflowResult => {
    const nodes: AppNodeType[] = [];
    const edges: Edge[] = [];

    // Fixed grid layout parameters
    const startX = startPosition.x;
    const startY = startPosition.y;
    const columnWidth = 500;  // Fixed width between columns
    const rowHeight = 250;    // Fixed height between rows

    // 1. Collect all related assets from unified assetRefs first.
    const assetRefs = getStoryboardAssetRefs(storyboard)
      .slice()
      .sort((a, b) => (assetRefSortWeight[a.type] ?? 9) - (assetRefSortWeight[b.type] ?? 9));
    const relatedAssets: Array<{ asset: Asset; ref: (typeof assetRefs)[number] }> = [];
    const addRelatedAsset = (asset: Asset | undefined) => {
      if (!asset) return;
      if (relatedAssets.some(item => item.asset.id === asset.id)) return;
      relatedAssets.push({
        asset,
        ref: assetRefs.find((ref) => ref.assetId === asset.id) || {
          assetId: asset.id,
          type: asset.type,
          role: 'reference',
          weight: 1,
        },
      });
    };

    assetRefs.forEach((ref) => addRelatedAsset(assets.find(a => a.id === ref.assetId)));

    const sceneRef = assetRefs.find((ref) => ref.type === 'scene');
    const resolvedSceneId = storyboard.sceneId || sceneRef?.assetId;
    const resolvedScene = resolvedSceneId
      ? assets.find(a => a.id === resolvedSceneId && a.type === 'scene')
      : undefined;
    const resolvedCharacters = (assetRefs.filter((ref) => ref.type === 'character').map((ref) => ref.assetId))
      .map(charId => assets.find(a => a.id === charId && a.type === 'character'))
      .filter((asset): asset is Asset => !!asset);
    const resolvedProps = (assetRefs.filter((ref) => ref.type === 'prop').map((ref) => ref.assetId))
      .map(propId => assets.find(a => a.id === propId && a.type === 'prop'))
      .filter((asset): asset is Asset => !!asset);

    // Calculate layout positions
    const totalRows = Math.max(relatedAssets.length, 1);
    
    // 2. Create Storyboard INFO_DISPLAY node (column 0, aligned with first asset row)
    const storyboardInfoId = generateNodeId('storyboard-info', storyboard.id);
    
    nodes.push({
      id: storyboardInfoId,
      type: 'appNode',
      position: { x: startX, y: startY }, // Align with first row
      data: {
        title: `分镜信息: ${storyboard.shot}`,
        type: NodeType.INFO_DISPLAY,
        status: NodeStatus.SUCCESS,
        content: storyboard.desc,
        assetInfo: {
          name: `分镜${storyboard.order}: ${storyboard.shot}`,
          desc: storyboard.desc,
          shot: storyboard.shot,
          shotType: storyboard.type,
          duration: storyboard.duration,
          order: storyboard.order,
          imageUrls: storyboard.imageUrls,
          videoUrls: storyboard.videoUrls,
          assetRefs,
          resolvedScene,
          resolvedCharacters,
          resolvedProps,
          // Spread any additional storyboard fields
          ...(storyboard as any),
          type: 'storyboard',
        },
      } as AppNodeData,
    });

    // 3. Create related asset info cards (column 1, vertically distributed)
    const assetInfoNodeIds: string[] = [];
    relatedAssets.forEach(({ asset, ref }, index) => {
      const assetY = startY + (index * rowHeight);
      const imageUrl = asset.imageUrl || (asset.imageUrls && asset.imageUrls[0]);
      
      const assetInfoId = generateNodeId('asset-info', `${asset.id}-${index}`);

      const assetTypeLabel = 
        asset.type === 'character' ? '角色' :
        asset.type === 'scene' ? '场景' :
        asset.type === 'prop' ? '道具' :
        asset.type === 'audio' ? '音频' : '素材';

      nodes.push({
        id: assetInfoId,
        type: 'appNode',
        position: { x: startX + columnWidth, y: assetY },
        data: {
          title: `${assetTypeLabel}: ${asset.name}`,
          type: NodeType.INFO_DISPLAY,
          status: NodeStatus.SUCCESS,
          content: asset.desc || asset.name,
          image: imageUrl,
          images: asset.imageUrls,
          assetInfo: {
            ...asset,
            refRole: ref.role,
            refWeight: ref.weight,
            imageUrl,
            imageUrls: asset.imageUrls,
            videoUrls: asset.videoUrls,
          },
        } as AppNodeData,
      });

      // Connect storyboard card to each related asset card for readability.
      edges.push({
        id: `e-${storyboardInfoId}-${assetInfoId}`,
        source: storyboardInfoId,
        target: assetInfoId,
        type: 'gradient',
      });

      assetInfoNodeIds.push(assetInfoId);
    });

    // Calculate center Y for output nodes (image and video)
    const totalHeight = (totalRows - 1) * rowHeight;
    const centerY = startY + (totalHeight / 2);

    // 4. Create storyboard IMAGE_GENERATOR node (column 2, centered vertically)
    // Use mergeImagePrompt if available, otherwise fall back to desc
    const storyboardImageId = generateNodeId('storyboard-image', storyboard.id);
    const hasStoryboardImages = storyboard.imageUrls && storyboard.imageUrls.length > 0;
    const mergeImagePrompt = (storyboard as any).mergeImagePrompt || storyboard.desc || '';
    
    nodes.push({
      id: storyboardImageId,
      type: 'appNode',
      position: { x: startX + columnWidth * 2, y: centerY },
      data: {
        title: '图像节点',
        type: NodeType.IMAGE_GENERATOR,
        status: hasStoryboardImages ? NodeStatus.SUCCESS : NodeStatus.IDLE,
        image: storyboard.imageUrls?.[0],
        images: storyboard.imageUrls,
        prompt: mergeImagePrompt, // Use merge_image_prompt from storyboard
      } as AppNodeData,
    });

    // Connect all related asset cards to storyboard image node.
    assetInfoNodeIds.forEach(assetInfoId => {
      edges.push({
        id: `e-${assetInfoId}-${storyboardImageId}`,
        source: assetInfoId,
        target: storyboardImageId,
        type: 'gradient',
      });
    });
    if (assetInfoNodeIds.length === 0) {
      edges.push({
        id: `e-${storyboardInfoId}-${storyboardImageId}`,
        source: storyboardInfoId,
        target: storyboardImageId,
        type: 'gradient',
      });
    }

    // 5. Create storyboard VIDEO_GENERATOR node (column 3, centered vertically)
    // Always create video node, use videoPrompt if available
    const storyboardVideoId = generateNodeId('storyboard-video', storyboard.id);
    const hasStoryboardVideos = storyboard.videoUrls && storyboard.videoUrls.length > 0;
    const videoPrompt = (storyboard as any).videoPrompt || storyboard.desc || '';
    
    nodes.push({
      id: storyboardVideoId,
      type: 'appNode',
      position: { x: startX + columnWidth * 3, y: centerY },
      data: {
        title: '视频节点',
        type: NodeType.VIDEO_GENERATOR,
        status: hasStoryboardVideos ? NodeStatus.SUCCESS : NodeStatus.IDLE,
        videoUri: storyboard.videoUrls?.[0],
        videoUris: storyboard.videoUrls,
        prompt: videoPrompt, // Use video_prompt from storyboard
      } as AppNodeData,
    });

    // Connect image to video
    edges.push({
      id: `e-${storyboardImageId}-${storyboardVideoId}`,
      source: storyboardImageId,
      target: storyboardVideoId,
      type: 'gradient',
    });

    return { nodes, edges };
  }, [generateNodeId]);

  /**
   * Apply workflow to canvas (replace existing nodes)
   */
  const applyWorkflow = useCallback((nodes: AppNodeType[], edges: Edge[]) => {
    setNodes(nodes);
    setEdges(edges);
  }, [setNodes, setEdges]);

  /**
   * Append workflow to canvas (add to existing nodes)
   */
  const appendWorkflow = useCallback((nodes: AppNodeType[], edges: Edge[]) => {
    setNodes(prev => [...prev, ...nodes]);
    setEdges(prev => [...prev, ...edges]);
  }, [setNodes, setEdges]);

  return {
    createNodesFromAsset,
    createWorkflowFromStoryboard,
    applyWorkflow,
    appendWorkflow,
  };
}

export default useAutoWorkflow;
