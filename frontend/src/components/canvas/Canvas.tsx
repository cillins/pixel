'use client';

import React, { useCallback, useMemo, useState, useEffect, memo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AnimatePresence } from 'framer-motion';
import dynamic from 'next/dynamic';
import {
  ReactFlow,
  Background,
  Connection,
  BackgroundVariant,
  NodeTypes,
  useReactFlow,
  useStore,
  useViewport,
  ConnectionLineType,
  MiniMap,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { AppNode } from './nodes/AppNode';
import { GroupNode } from './nodes/GroupNode';
import { GradientEdge } from './edges/GradientEdge';
import { NodeType } from './types/node';
import { Orbit, Share2, Sparkles, X } from 'lucide-react';
import { CanvasContextMenu } from './controls/CanvasContextMenu';
import { CanvasViewportControls } from './controls/CanvasViewportControls';
import { CanvasShortcuts } from './controls/CanvasShortcuts';
import { OnboardingTour } from './controls/OnboardingTour';
import { BatchGenerationToolbar } from './controls/BatchGenerationToolbar';
import { GenerationQueuePanel } from './panels/GenerationQueuePanel';
import { PromptTemplateLibrary } from './panels/PromptTemplateLibrary';
import { CanvasProviders } from './CanvasProviders';
import { useSocketInteraction } from './hooks/useSocketInteraction';
import { useCanvasHotkeys } from './hooks/useCanvasHotkeys';
import { useCanvasDragDrop } from './hooks/useCanvasDragDrop';
import { useNodeSnapping } from './hooks/useNodeSnapping';
import { useCanvasNavigation } from './hooks/useCanvasNavigation';
import { useCanvasContextMenu } from './hooks/useCanvasContextMenu';
import { Sidebar } from './panels/docks/CanvasLeftDock';
import { useProjectStore } from '@lib/store/project';

import { NodeStatus } from './types/node';

import { useCanvasContext, CanvasContextType } from './CanvasContext';
import { useAssetSaver } from './hooks/useAssetSaver';
import { useCanvasEvents } from './hooks/useCanvasEvents';
import { useResumeTaskPolling } from './hooks/useResumeTaskPolling';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { LoadingState } from '@/components/ui/loading-state';

// Managers
import { useCanvasPersistence } from './managers/useCanvasPersistence';
import { useGenerationHistory } from './managers/useGenerationHistory';
import { useCanvasInteraction } from './managers/useCanvasInteraction';
import { useCanvasStore } from '@lib/store/canvas';
import { useAutoWorkflow } from './hooks/useAutoWorkflow';
import { SaveFeedback } from './SaveFeedback';
import { CanvasHeader } from './CanvasHeader';
import { useModelStore } from '@lib/store/modelStore';
import { useUIStore } from '@/lib/store/uiStore';
import { logger } from '@/lib/utils/logger';
import { cn } from '@/utils';
import { pixelClass } from '@/components/ui/pixel-primitives';

const log = logger.namespace('Canvas');

const summarizeAssetStoryboards = (asset: any, storyboards: any[]) => {
  const related = storyboards
    .filter((storyboard) => {
      if (asset.type === 'character') return storyboard.characterIds?.includes(asset.id);
      if (asset.type === 'scene') return storyboard.sceneId === asset.id;
      if (asset.type === 'prop') return storyboard.propIds?.includes(asset.id);
      return false;
    })
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 8);

  return {
    relatedStoryboards: asset.relatedStoryboards || related.map((storyboard) => ({
      id: storyboard.id,
      order: storyboard.order,
      shot: storyboard.shot,
      desc: storyboard.desc,
      location: storyboard.location,
      time: storyboard.time,
    })),
    appearanceSummary: asset.appearanceSummary || related
      .map((storyboard) => storyboard.desc)
      .filter(Boolean)
      .slice(0, 3)
      .join('\n'),
  };
};

const mergeLatestAssetInfo = (info: any, asset: any, storyboards: any[]) => {
  const context = summarizeAssetStoryboards(asset, storyboards);
  const latest = {
    ...info,
    ...asset,
    relatedStoryboards: context.relatedStoryboards,
    appearanceSummary: context.appearanceSummary,
    appearance: asset.appearance || info.appearance || context.appearanceSummary,
    imagePrompt: asset.imagePrompt || info.imagePrompt || context.appearanceSummary || asset.desc,
    desc: asset.desc || info.desc,
    tags: asset.tags || info.tags || [],
    imageUrl: asset.imageUrl || info.imageUrl,
    imageUrls: asset.imageUrls || info.imageUrls,
    videoUrls: asset.videoUrls || info.videoUrls,
  };

  return latest;
};

// Lazy load heavy components
const ImageCropper = dynamic(() => import('./controls/ImageCropper').then(mod => ({ default: mod.ImageCropper })), {
  loading: () => <LoadingState message="加载裁剪工具..." />,
  ssr: false
});

const SketchEditor = dynamic(() => import('./controls/SketchEditor').then(mod => ({ default: mod.SketchEditor })), {
  loading: () => <LoadingState message="加载绘图工具..." />,
  ssr: false
});

const ProjectDetailsModal = dynamic(() => import('./panels/management/project-details/index').then(mod => ({ default: mod.ProjectDetailsModal })), {
  loading: () => <LoadingState message="加载项目详情..." />,
  ssr: false
});

const ExpandedView = dynamic(() => import('./panels/ExpandedView').then(mod => ({ default: mod.ExpandedView })), {
  loading: () => <LoadingState message="加载预览..." />,
  ssr: false
});

const RightSidebar = dynamic(() => import('./panels/docks/CanvasRightDock').then(mod => ({ default: mod.RightSidebar })), {
  ssr: false
});

const InteractionInput = dynamic(
  () => import('./InteractionInput').then(mod => ({ default: mod.InteractionInput })),
  { ssr: false, loading: () => <LoadingState message="加载输入栏..." /> }
);

const nodeTypes: NodeTypes = {
  appNode: AppNode,
};

const edgeTypes = {
  gradient: GradientEdge,
  default: GradientEdge,
};

// Memoized components to prevent unnecessary re-renders
const MemoizedSidebar = memo(Sidebar);
const MemoizedRightSidebar = memo(RightSidebar);
const MemoizedCanvasContextMenu = memo(CanvasContextMenu);

function Flow() {
  const [isMiniMapOpen, setIsMiniMapOpen] = useState(false);
  const [isQueuePanelOpen, setIsQueuePanelOpen] = useState(false);
  const [isBatchToolbarOpen, setIsBatchToolbarOpen] = useState(false);
  const [isTemplateLibraryOpen, setIsTemplateLibraryOpen] = useState(false);

  // Ctrl+Q shortcut for queue panel, Ctrl+B for batch generation, Ctrl+T for template library
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'q') {
        e.preventDefault();
        setIsQueuePanelOpen(prev => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        setIsBatchToolbarOpen(prev => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 't') {
        e.preventDefault();
        setIsTemplateLibraryOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const isConnecting = useStore((state: any) => !!state.connectionNodeId);
  const {
    onClose,
    onUpdateAsset,
    onUpdateStoryboard,
    activeCanvasId,
    activeCanvasType,
    switchCanvas,
    isCanvasLoaded,
    currentCanvasMetadata
  } = useCanvasContext();

  // Select from store — batch related selectors to reduce re-renders
  const {
    nodes, edges, onNodesChange, onEdgesChange, setNodes, setEdges, onConnect,
    saveHistory: takeSnapshot, undo, redo,
    groups, selectedGroupId, setSelectedGroupId,
    createGroupFromSelected, deleteGroup, ungroup, updateGroup,
  } = useCanvasStore(useShallow((s) => ({
    nodes: s.nodes,
    edges: s.edges,
    onNodesChange: s.onNodesChange,
    onEdgesChange: s.onEdgesChange,
    setNodes: s.setNodes,
    setEdges: s.setEdges,
    onConnect: s.onConnect,
    saveHistory: s.saveHistory,
    undo: s.undo,
    redo: s.redo,
    groups: s.groups,
    selectedGroupId: s.selectedGroupId,
    setSelectedGroupId: s.setSelectedGroupId,
    createGroupFromSelected: s.createGroupFromSelected,
    deleteGroup: s.deleteGroup,
    ungroup: s.ungroup,
    updateGroup: s.updateGroup,
  })));

  const { screenToFlowPosition, zoomIn, zoomOut, zoomTo, fitView } = useReactFlow();
  const { zoom } = useViewport();

  // Check model availability — only subscribe to what we need
  const { imageModels, videoModels, llmModels } = useModelStore(
    useShallow((s) => ({ imageModels: s.imageModels, videoModels: s.videoModels, llmModels: s.llmModels }))
  );

  // Warn if models are not loaded (only once on mount)
  const hasWarnedRef = useRef(false);
  useEffect(() => {
    if (hasWarnedRef.current) return;
    const hasModels = Object.keys(imageModels).length > 0 ||
                     Object.keys(videoModels).length > 0 ||
                     Object.keys(llmModels).length > 0;

    if (!hasModels) {
      log.warn('No models loaded yet. Node creation may use fallback defaults.');
    }
    hasWarnedRef.current = true;
  }, []);

  const defaultEdgeOptions = useMemo(() => ({
        type: 'gradient',
        // animated: true,
    }), []);

    const isSaving = useCanvasStore((state) => state.isSaving);
    const isDirty = useCanvasStore((state) => state.isDirty);
    const lastSavedAt = useCanvasStore((state) => state.lastSavedAt);

    // Select from project store
    const assets = useProjectStore((state) => state.assets);
    const storyboards = useProjectStore((state) => state.storyboards);
    const episodes = useProjectStore((state) => state.episodes);
    const projectName = useProjectStore((state) => state.name);

    // Memoize sorted storyboards for consistent navigation and shortcuts
    const sortedStoryboards = useMemo(() => {
        const episodeOrderMap = new Map(episodes.map(e => [e.id, e.order]));
        return [...storyboards].sort((a, b) => {
            const orderA = episodeOrderMap.get(a.episodeId) ?? Infinity;
            const orderB = episodeOrderMap.get(b.episodeId) ?? Infinity;
            if (orderA !== orderB) return orderA - orderB;
            return a.order - b.order;
        });
    }, [storyboards, episodes]);

    const deleteAsset = useProjectStore((state) => state.deleteAsset);

    const [manualSaveRequested, setManualSaveRequested] = useState(false);
    const updateAsset = useProjectStore((state) => state.updateAsset);
    const projectId = useProjectStore((state) => state.id);
    const autoWorkflowKeyRef = useRef<string | null>(null);

    const { saveAsset } = useAssetSaver();

    // Select from canvas store
    const generationHistory = useCanvasStore((state) => state.generationHistory);
    const setGenerationHistory = useCanvasStore((state) => state.setGenerationHistory);

    const { confirm, ConfirmDialog } = useConfirm();

    // --- Managers ---

    // 1. History Manager (Generation History)
    const { loadHistory } = useGenerationHistory();

    useEffect(() => {
        loadHistory();
    }, [loadHistory]);

    // 2. Persistence Manager
    const { saveImmediately, isSaving: isSavingMutation, saveError } = useCanvasPersistence({
        nodes,
        edges,
        activeCanvasId: activeCanvasId || null,
        activeCanvasType: activeCanvasType || 'main',
        isCanvasLoaded: !!isCanvasLoaded,
        canvasMetadata: currentCanvasMetadata
    });

  // Context for Saving - memoized to prevent recreation
  const saveContext = useMemo(() => ({
      assetId: activeCanvasType === 'asset' ? (activeCanvasId || null) : null,
      storyboardId: activeCanvasType === 'storyboard' ? (activeCanvasId || null) : null
  }), [activeCanvasType, activeCanvasId]);

  // 4. Interaction Manager
  const {
      handleAddNode,
      handleSketchResult,
      handleInteractionGenerate,
      handleCreateAndConnect: handleCreateAndConnectManager
  } = useCanvasInteraction({
      saveContext,
      setNodes,
      setEdges,
      saveAsset
  });

  // 5. Auto Workflow Manager
  const {
    createNodesFromAsset,
    createWorkflowFromStoryboard,
  } = useAutoWorkflow();


  const { isValidConnection } = useSocketInteraction(nodes, setEdges);
  const { onDragOver, onDrop } = useCanvasDragDrop(setNodes);

  // 画布加载后恢复进行中的异步任务轮询（音乐/音频/歌词等，与各节点写入 taskId 逻辑统一）
  useResumeTaskPolling();
  const { onNodeDrag } = useNodeSnapping(setNodes);

  // Handle custom keyboard shortcut events
  useEffect(() => {
    const handleFitView = () => {
      fitView({
        duration: 300,
        padding: {
          top: 0.1,
          right: 0.15,
          bottom: 0.15,
          left: 0.12
        },
        minZoom: 0.5,
        maxZoom: 1.2
      });
    };

    const handleZoomIn = () => {
      zoomIn({ duration: 200 });
    };

    const handleZoomOut = () => {
      zoomOut({ duration: 200 });
    };

    window.addEventListener('canvas:fitView', handleFitView);
    window.addEventListener('canvas:zoomIn', handleZoomIn);
    window.addEventListener('canvas:zoomOut', handleZoomOut);

    return () => {
      window.removeEventListener('canvas:fitView', handleFitView);
      window.removeEventListener('canvas:zoomIn', handleZoomIn);
      window.removeEventListener('canvas:zoomOut', handleZoomOut);
    };
  }, [fitView, zoomIn, zoomOut]);

  const handleManualSave = useCallback(() => {
      setManualSaveRequested(true);
      saveImmediately();
  }, [saveImmediately]);

  const { handleSwitchNext, handleSwitchPrev } = useCanvasNavigation({
      activeCanvasType: (activeCanvasType as 'asset' | 'storyboard' | 'main') || null,
      activeCanvasId: activeCanvasId || null,
      assets,
      storyboards: sortedStoryboards,
      switchCanvas: switchCanvas || undefined,
  });

  const { setClipboard, clipboard, pasteNodes } = useCanvasHotkeys({
    undo,
    redo,
    saveHistory: takeSnapshot,
    save: handleManualSave,
    switchNext: handleSwitchNext,
    switchPrev: handleSwitchPrev,
    switchCanvas,
    assets,
    storyboards: sortedStoryboards,
    createGroup: createGroupFromSelected,
    selectedNodeIds: useCanvasStore((state) => state.selectedNodeIds)
  });

  const onConnectWrapper = useCallback((params: Connection) => {
      takeSnapshot();
      onConnect(params);
  }, [onConnect, takeSnapshot]);

  const onNodeDragStart = useCallback(() => {
      takeSnapshot();
  }, [takeSnapshot]);

  // Auto-generate workflow when canvas is loaded but empty
  useEffect(() => {
      if (!isCanvasLoaded) return;

      const hasOnlyLegacyOrphanInfoCard =
          edges.length === 0 &&
          nodes.length === 1 &&
          (activeCanvasType === 'asset' || activeCanvasType === 'storyboard') &&
          nodes[0]?.type === 'appNode' &&
          nodes[0]?.data?.type === NodeType.INFO_DISPLAY &&
          typeof nodes[0]?.id === 'string' &&
          nodes[0].id.startsWith('node-');

      // If canvas already has meaningful content, don't auto-generate.
      if (nodes.length > 0 && !hasOnlyLegacyOrphanInfoCard) return;

      if (activeCanvasType === 'asset' && activeCanvasId) {
          const asset = assets.find(a => a.id === activeCanvasId);
          if (asset) {
              const autoKey = `${projectId}:asset:${asset.id}`;
              if (autoWorkflowKeyRef.current === autoKey) return;
              autoWorkflowKeyRef.current = autoKey;
              log.log('Auto-generating workflow for asset:', asset.name);
              const { nodes: workflowNodes, edges: workflowEdges } = createNodesFromAsset(
                  asset,
                  { x: 100, y: 100 },
                  sortedStoryboards
              );
              setNodes(workflowNodes);
              setEdges(workflowEdges);

              // Auto-fit view with safe area padding (avoid docks and input)
              setTimeout(() => {
                  fitView({
                      duration: 300,
                      padding: {
                          top: 0.1,      // 10% top padding
                          right: 0.15,   // 15% right padding (avoid right dock)
                          bottom: 0.15,  // 15% bottom padding (avoid input box)
                          left: 0.12     // 12% left padding (avoid left dock)
                      },
                      minZoom: 0.5,
                      maxZoom: 1.2
                  });
              }, 50);
          }
      } else if (activeCanvasType === 'storyboard' && activeCanvasId) {
          const storyboard = storyboards.find(s => s.id === activeCanvasId);
          if (storyboard) {
              const autoKey = `${projectId}:storyboard:${storyboard.id}`;
              if (autoWorkflowKeyRef.current === autoKey) return;
              autoWorkflowKeyRef.current = autoKey;
              log.log('Auto-generating workflow for storyboard:', storyboard.shot);
              const { nodes: workflowNodes, edges: workflowEdges } = createWorkflowFromStoryboard(
                  storyboard,
                  assets,
                  { x: 100, y: 100 }
              );
              setNodes(workflowNodes);
              setEdges(workflowEdges);

              // Auto-fit view with safe area padding (avoid docks and input)
              setTimeout(() => {
                  fitView({
                      duration: 300,
                      padding: {
                          top: 0.1,      // 10% top padding
                          right: 0.15,   // 15% right padding (avoid right dock)
                          bottom: 0.15,  // 15% bottom padding (avoid input box)
                          left: 0.12     // 12% left padding (avoid left dock)
                      },
                      minZoom: 0.5,
                      maxZoom: 1.2
                  });
              }, 50);
          }
      } else if (activeCanvasType === 'main' && sortedStoryboards.length > 0) {
          const storyboard = sortedStoryboards[0];
          const autoKey = `${projectId}:main:${activeCanvasId ?? 'default'}:${storyboard.id}`;
          if (autoWorkflowKeyRef.current === autoKey) return;
          autoWorkflowKeyRef.current = autoKey;
          log.log('Auto-generating main canvas workflow from first storyboard:', storyboard.shot);
          const { nodes: workflowNodes, edges: workflowEdges } = createWorkflowFromStoryboard(
              storyboard,
              assets,
              { x: 100, y: 100 }
          );
          setNodes(workflowNodes);
          setEdges(workflowEdges);

          setTimeout(() => {
              fitView({
                  duration: 300,
                  padding: {
                      top: 0.1,
                      right: 0.15,
                      bottom: 0.15,
                      left: 0.12
                  },
                  minZoom: 0.5,
                  maxZoom: 1.2
              });
          }, 50);
      }
	  }, [isCanvasLoaded, nodes, edges.length, activeCanvasType, activeCanvasId, projectId, assets, storyboards, sortedStoryboards, createNodesFromAsset, createWorkflowFromStoryboard, setNodes, setEdges, fitView]);

	  // Keep saved INFO_DISPLAY node snapshots in sync with the latest asset data.
	  // Older canvases store assetInfo inside node data, so updated role/appearance/prompt
	  // fields would otherwise not appear until the canvas is regenerated.
	  useEffect(() => {
	      if (!isCanvasLoaded || assets.length === 0 || nodes.length === 0) return;

	      let changed = false;
	      const nextNodes = nodes.map((node) => {
	          if (node.type !== 'appNode' || node.data?.type !== NodeType.INFO_DISPLAY) return node;

	          const currentInfo = (node.data.assetInfo || {}) as any;
	          const assetId = currentInfo.id || (activeCanvasType === 'asset' ? activeCanvasId : null);
	          const latestAsset = assetId ? assets.find((asset) => asset.id === assetId) : undefined;
	          if (!latestAsset) return node;

	          const nextInfo = mergeLatestAssetInfo(currentInfo, latestAsset, sortedStoryboards);
	          const nextContent = latestAsset.desc || node.data.content;
	          const nextTitle = node.data.title?.includes(':')
	              ? node.data.title
	              : `${latestAsset.name || currentInfo.name || '资产'}信息`;

	          const currentRelatedKey = JSON.stringify(currentInfo.relatedStoryboards || []);
	          const nextRelatedKey = JSON.stringify(nextInfo.relatedStoryboards || []);

	          if (
	              nextInfo.desc === currentInfo.desc &&
	              nextInfo.appearance === currentInfo.appearance &&
	              nextInfo.imagePrompt === currentInfo.imagePrompt &&
	              nextRelatedKey === currentRelatedKey &&
	              nextContent === node.data.content
	          ) {
	              return node;
	          }

	          changed = true;
	          return {
	              ...node,
	              data: {
	                  ...node.data,
	                  title: nextTitle,
	                  content: nextContent,
	                  assetInfo: nextInfo,
	              },
	          };
	      });

	      if (changed) {
	          setNodes(nextNodes);
	      }
	  }, [isCanvasLoaded, nodes, assets, sortedStoryboards, activeCanvasType, activeCanvasId, setNodes]);

	  const sidebarSourceContext = useMemo(() => {
      if (activeCanvasType === 'asset' && activeCanvasId) return { id: activeCanvasId, type: 'asset' as const };
      if (activeCanvasType === 'storyboard' && activeCanvasId) return { id: activeCanvasId, type: 'storyboard' as const };
      return null;
  }, [activeCanvasType, activeCanvasId]);

  // Context Menu (delegated to hook)
  const {
      contextMenu, contextMenuTarget, setContextMenu, setContextMenuTarget,
      replaceVideoInputRef, replaceImageInputRef,
      onNodeContextMenu, onEdgeContextMenu, onPaneContextMenu, onPaneClick, onPaneDoubleClick,
      handleCopyNode, handleReplaceMedia, handleDeleteNode, handleDeleteEdge,
      handleReplaceFile, handleCreateAndConnect,
  } = useCanvasContextMenu({
      nodes, edges, setNodes, setEdges,
      takeSnapshot, setClipboard,
      handleCreateAndConnectManager,
  });

  // --- Missing State from Canvas.tsx ---
    const {
      cropRequest,
      setCropRequest,
      handleClick,
      setHandleClick,
      expandedMedia
    } = useCanvasEvents();

  // Sync handleClick to Context Menu
  useEffect(() => {
      if (handleClick) {
          setContextMenu({
              visible: true,
              x: handleClick.x,
              y: handleClick.y,
              id: handleClick.nodeId
          });
          setContextMenuTarget({ type: 'handle-create', nodeId: handleClick.nodeId });
          setHandleClick(null);
      }
  }, [handleClick, setHandleClick]);

  const [isSketchEditorOpen, setIsSketchEditorOpen] = useState(false);
  const [isProjectDetailsOpen, setIsProjectDetailsOpen] = useState(false);

  // --- Dock Interaction ---
  const [dockConnectionStart, setDockConnectionStart] = useState<{ x: number, y: number } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const handleAddToLibrary = useCallback((item: any) => {
      const type = item.type.includes('video') ? 'video' : 'image';
      // Prefer item.context (original generation context) over current context
      const targetContext = item.context || saveContext;
      saveAsset(type, item.src, item.title || 'Saved Asset', { prompt: item.title }, targetContext);
  }, [saveAsset, saveContext]);

  // Memoized handlers for sidebar
  const handleHistoryItemClick = useCallback((item: any) => {
      const type = item.type.includes('image') ? NodeType.IMAGE_GENERATOR : NodeType.VIDEO_GENERATOR;
      const data = item.type.includes('image') ? { image: item.src } : { videoUri: item.src };
      const pos = screenToFlowPosition({ x: window.innerWidth/2 - 200, y: window.innerHeight/2 - 150 });
      handleAddNode(type, pos, data);
  }, [screenToFlowPosition, handleAddNode]);

  const handleDeleteHistory = useCallback((id: string) => {
      setGenerationHistory(prev => prev.filter(i => i.id !== id));
  }, [setGenerationHistory]);

  const handleRenameAsset = useCallback((id: string, name: string) => {
      updateAsset(id, { name });
  }, [updateAsset]);

  const handleClearCanvas = useCallback(() => {
      confirm({
          title: '确认清空画布？',
          description: '确定要清空画布吗？此操作无法撤销。',
          variant: 'destructive',
          onConfirm: () => {
              setNodes([]);
              setEdges([]);
          }
      });
  }, [confirm, setNodes, setEdges]);

  const handleUndo = useCallback(() => undo(), [undo]);

  return (
    <>
    <ConfirmDialog />
    <div
        className={cn("relative h-full w-full overflow-hidden bg-background", isConnecting && "is-connecting")}
        onDragOver={onDragOver}
        onDrop={onDrop}
        onMouseMove={(e) => setMousePos({ x: e.clientX, y: e.clientY })}
        onMouseUp={() => setDockConnectionStart(null)}
    >
        <div className="absolute inset-0 noise-bg pointer-events-none z-0" />

        {dockConnectionStart && (
             <svg className="absolute inset-0 pointer-events-none z-[2000] overflow-visible" style={{ width: '100%', height: '100%' }}>
                 <line
                     x1={dockConnectionStart.x} y1={dockConnectionStart.y}
                     x2={mousePos.x} y2={mousePos.y}
                     stroke="#22d3ee" strokeWidth="2" strokeDasharray="5,5"
                     className="animate-pulse"
                 />
                 <circle cx={dockConnectionStart.x} cy={dockConnectionStart.y} r="4" fill="#22d3ee" />
                 <circle cx={mousePos.x} cy={mousePos.y} r="4" fill="#22d3ee" />
             </svg>
        )}



        <MemoizedSidebar
            onAddNode={(type, data) => handleAddNode(type, undefined, data)}
            onUndo={handleUndo}
            assetHistory={generationHistory}
            projectAssets={assets}
            projectStoryboards={storyboards}
            projectEpisodes={episodes}
            onHistoryItemClick={handleHistoryItemClick}
            onDeleteAsset={handleDeleteHistory}
            onDeleteProjectAsset={deleteAsset}
            onRenameAsset={handleRenameAsset}
            onAddToLibrary={handleAddToLibrary}
            sourceContext={sidebarSourceContext}
            onOpenProjectDetails={() => setIsProjectDetailsOpen(true)}
            onClear={handleClearCanvas}
        />

        <SaveFeedback
            isSaving={isSaving}
            lastSavedAt={lastSavedAt || undefined}
            error={saveError}
            trigger={manualSaveRequested}
            onComplete={() => setManualSaveRequested(false)}
        />

        <CanvasHeader
            title={projectName || '未命名项目'}
            rightContent={
                <div className="flex items-center gap-2.5">
                    <button className={cn("flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold", pixelClass.controlActive)}>
                        <Orbit className="h-5 w-5" />
                        200
                    </button>
                    <button className={cn("flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold", pixelClass.controlActive)}>
                        <Sparkles className="h-5 w-5" />
                        社区
                    </button>
                    <button className={cn("flex h-10 w-10 items-center justify-center rounded-full", pixelClass.controlActive)}>
                        <Share2 className="h-5 w-5" />
                    </button>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className={cn("flex h-10 w-10 items-center justify-center rounded-full", pixelClass.controlActive)}
                        >
                            <X size={20} />
                        </button>
                    )}
                </div>
            }
        />

        <input type="file" ref={replaceVideoInputRef} className="hidden" accept="video/*" onChange={(e) => handleReplaceFile(e, 'video')} />
        <input type="file" ref={replaceImageInputRef} className="hidden" accept="image/*" onChange={(e) => handleReplaceFile(e, 'image')} />

        <ReactFlow
            nodes={nodes.filter((n) => n.type === 'appNode')}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnectWrapper}
            isValidConnection={isValidConnection}
            onNodeDrag={onNodeDrag}
            onNodeDragStart={onNodeDragStart}
            onNodeContextMenu={onNodeContextMenu}
            onEdgeContextMenu={onEdgeContextMenu}
            onPaneContextMenu={onPaneContextMenu}
            onPaneClick={onPaneClick}
            onDoubleClick={onPaneDoubleClick}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            defaultViewport={{ x: 0, y: 0, zoom: 0.75 }}
            className="bg-black"
            colorMode="dark"
            minZoom={0.1}
            maxZoom={4}
            defaultEdgeOptions={defaultEdgeOptions}
            connectionLineType={ConnectionLineType.Bezier}
            proOptions={{ hideAttribution: true }}
            connectionLineStyle={{ stroke: 'rgba(255,255,255,0.8)', strokeWidth: 2 }}
        >
            <Background
                variant={BackgroundVariant.Dots}
                gap={24}
                size={1}
                color="#ffffff"
                className="opacity-[0.10]"
            />
            {isMiniMapOpen && (
                <MiniMap
                    position="bottom-left"
                    style={{ width: 240, height: 140 }}
                    className="!left-6 !bottom-20 !m-0 bg-black/40 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden shadow-xl z-50 animate-in fade-in slide-in-from-bottom-4 duration-300"
                    nodeColor={() => '#3b82f6'}
                    maskColor="rgba(0, 0, 0, 0.6)"
                    nodeStrokeColor="transparent"
                    nodeBorderRadius={4}
                    zoomable
                    pannable
                />
            )}
        </ReactFlow>

        {/* Render Groups — pre-compute grouped nodes outside the loop */}
        {(() => {
          const nodesByGroup = new Map<string, typeof nodes>();
          for (const n of nodes) {
            const pid = n.parentId as string | undefined;
            if (pid) {
              const arr = nodesByGroup.get(pid);
              if (arr) arr.push(n);
              else nodesByGroup.set(pid, [n]);
            }
          }
          return groups.map((group) => {
            const groupNodes = nodesByGroup.get(group.id) ?? [];

          return (
            <GroupNode
              key={group.id}
              group={group}
              isSelected={selectedGroupId === group.id}
              onSelect={() => setSelectedGroupId(group.id)}
              onUpdate={(updates) => updateGroup(group.id, updates)}
              onDelete={() => deleteGroup(group.id)}
              onUngroup={() => ungroup(group.id)}
              onContextMenu={(e) => {
                setContextMenu({
                  visible: true,
                  x: e.clientX,
                  y: e.clientY,
                  id: group.id
                });
                setContextMenuTarget({ type: 'group', id: group.id });
              }}
              onDragStart={() => {
                takeSnapshot();
              }}
              onDrag={(dx: number, dy: number) => {
                const gid = group.id;
                // Move all nodes in the group
                setNodes((prevNodes) =>
                  prevNodes.map(node => {
                    if (node.parentId === gid) {
                      return {
                        ...node,
                        position: {
                          x: node.position.x + dx,
                          y: node.position.y + dy
                        }
                      };
                    }
                    return node;
                  })
                );
                // Update group position
                updateGroup(gid, {
                  x: group.x + dx,
                  y: group.y + dy
                });
              }}
              onDragEnd={() => {
                // Group position already updated during drag
              }}
            />
          );
        });
        })()}

        <CanvasViewportControls
          isMiniMapOpen={isMiniMapOpen}
          onToggleMiniMap={() => setIsMiniMapOpen(!isMiniMapOpen)}
          onToggleQueuePanel={() => setIsQueuePanelOpen(!isQueuePanelOpen)}
          isQueuePanelOpen={isQueuePanelOpen}
        />
        <CanvasShortcuts />

        {contextMenu && contextMenuTarget && (
            <MemoizedCanvasContextMenu
                contextMenu={contextMenu}
                target={contextMenuTarget}
                nodes={nodes}
                clipboard={clipboard}
                onClose={() => setContextMenu(null)}
                onCreateNode={(type, data) => handleAddNode(type, screenToFlowPosition({ x: contextMenu.x, y: contextMenu.y }), data)}
                onCreateAndConnect={handleCreateAndConnect}
                onCopyNode={handleCopyNode}
                onReplaceMedia={handleReplaceMedia}
                onDeleteNode={handleDeleteNode}
                onPaste={() => pasteNodes({ x: contextMenu.x, y: contextMenu.y })}
                onDeleteEdge={handleDeleteEdge}
                onCreateGroup={() => createGroupFromSelected()}
                onUngroup={ungroup}
                onDeleteGroup={deleteGroup}
            />
        )}

        {/* Overlays */}
        {cropRequest && <ImageCropper />}
        {expandedMedia && <ExpandedView />}
        {isSketchEditorOpen && <SketchEditor onClose={() => setIsSketchEditorOpen(false)} onGenerate={handleSketchResult} />}
        {isProjectDetailsOpen && <ProjectDetailsModal isOpen={isProjectDetailsOpen} onClose={() => setIsProjectDetailsOpen(false)} />}

        <MemoizedRightSidebar
            activeCanvasId={activeCanvasId || null}
            activeCanvasType={activeCanvasType || 'main'}
            onSwitchCanvas={switchCanvas || (async () => {})}
        />

        {/* Interaction Input */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-50">
            <InteractionInput
                onGenerate={handleInteractionGenerate}
            />
        </div>

        {/* Onboarding Tour */}
        <OnboardingTour />

        {/* Batch Generation Toolbar */}
        <AnimatePresence>
          {isBatchToolbarOpen && (
            <BatchGenerationToolbar
              onClose={() => setIsBatchToolbarOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Generation Queue Panel */}
        <GenerationQueuePanel
          isOpen={isQueuePanelOpen}
          onClose={() => setIsQueuePanelOpen(false)}
        />

        {/* Prompt Template Library */}
        <PromptTemplateLibrary
          isOpen={isTemplateLibraryOpen}
          onClose={() => setIsTemplateLibraryOpen(false)}
          onSelectTemplate={(template) => {
            // Handle template selection - copy to clipboard for now
            navigator.clipboard.writeText(template.content);
            // Could also apply directly to selected node
          }}
        />
    </div>
    </>
  );
}

export function Canvas(props: CanvasContextType) {
  return (
    <CanvasProviders {...props}>
        <Flow />
    </CanvasProviders>
  );
}
