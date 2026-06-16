import { useEffect, useState, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AppNodeType } from '../types/node';
import { useProjectStore } from '@/lib/store/project';
import { useCanvasContext } from '../CanvasContext';
import { loadCanvasStateFromStorage } from '../services/storage';
import { Edge } from '@xyflow/react';
import { useCanvasStore } from '@/lib/store/canvas';
import { 
    useProjectCanvases, 
    useAssetCanvas, 
    useStoryboardCanvas, 
    useCreateGeneralCanvas 
} from '@/lib/hooks/useCanvasMetadata';
import { errorRecovery } from '@/lib/utils/errorRecovery';
import { logger } from '@/lib/utils/logger';

const log = logger.namespace('CanvasInit');

interface UseCanvasInitializationProps {
    setNodes: React.Dispatch<React.SetStateAction<AppNodeType[]>>;
    setEdges: React.Dispatch<React.SetStateAction<Edge[]>>;
    getStorageKey: (id: string | null, type: string) => string;
}

export const useCanvasInitialization = ({
    setNodes,
    setEdges,
    getStorageKey
}: UseCanvasInitializationProps) => {
    const { projectId } = useProjectStore(
        useShallow((s) => ({ projectId: s.id }))
    );
    const { initialAssetId, initialStoryboardId } = useCanvasContext();
    const setGenerationHistory = useCanvasStore(state => state.setGenerationHistory);

    // Active canvas id semantics:
    // - main: canvas metadata id
    // - asset/storyboard: related entity id (asset id / storyboard id)
    const [activeCanvasId, setActiveCanvasId] = useState<string | null>(
        initialAssetId ?? initialStoryboardId ?? null
    );
    const [activeCanvasType, setActiveCanvasType] = useState<'main' | 'asset' | 'storyboard'>(
        initialAssetId ? 'asset' : initialStoryboardId ? 'storyboard' : 'main'
    );
    const [isCanvasLoaded, setIsCanvasLoaded] = useState(false);

    // Query canvas metadata using new hooks
    const { data: generalCanvases, isLoading: isLoadingGeneral } = useProjectCanvases(
        projectId || '', 
        'general'
    );
    const { data: assetCanvas } = useAssetCanvas(
        activeCanvasType === 'asset' ? activeCanvasId : initialAssetId || null
    );
    const { data: storyboardCanvas } = useStoryboardCanvas(
        activeCanvasType === 'storyboard' ? activeCanvasId : initialStoryboardId || null
    );
    const { mutate: createGeneralCanvas } = useCreateGeneralCanvas();
    const createGeneralCanvasRef = useRef(createGeneralCanvas);
    createGeneralCanvasRef.current = createGeneralCanvas;

    // Refs for init effect: read latest in init without re-running when workspace/canvas list updates (avoids max update depth on new project)
    const generalCanvasesRef = useRef(generalCanvases);
    const assetCanvasRef = useRef(assetCanvas);
    const storyboardCanvasRef = useRef(storyboardCanvas);
    generalCanvasesRef.current = generalCanvases;
    assetCanvasRef.current = assetCanvas;
    storyboardCanvasRef.current = storyboardCanvas;

    // 打开项目时若无通用画布则自动创建一个（每个 projectId 只尝试一次，避免重复创建）
    const hasTriedCreateForProjectRef = useRef<string | null>(null);

    useEffect(() => {
        if (!projectId) {
            hasTriedCreateForProjectRef.current = null;
            return;
        }
        // 仅当接口已返回（非 loading）且明确返回空列表时才创建，避免 query 未就绪时误判
        if (isLoadingGeneral) return;
        if (generalCanvases === undefined || generalCanvases === null) return;
        if (activeCanvasType === 'main' && !activeCanvasId && generalCanvases.length > 0) {
            setActiveCanvasId(generalCanvases[0].id);
            setIsCanvasLoaded(false);
            return;
        }
        const listEmpty = generalCanvases.length === 0;
        const alreadyTried = hasTriedCreateForProjectRef.current === projectId;
        if (!listEmpty || alreadyTried) return;

        hasTriedCreateForProjectRef.current = projectId;
        log.log('Creating default general canvas for project:', projectId);
        const mutate = createGeneralCanvasRef.current;
        mutate(
            {
                projectId,
                data: { name: '通用画布' },
            },
            {
                onSuccess: (canvas: { id: string }) => {
                    log.log('Default canvas created:', canvas.id);
                    // 推迟到下一 tick 再 setState，避免与 React Query 的乐观更新在同一 commit 中触发连锁渲染
                    const id = canvas.id;
                    queueMicrotask(() => {
                        setActiveCanvasId(id);
                        setActiveCanvasType('main');
                        setIsCanvasLoaded(false);
                    });
                },
                onError: (error: Error) => {
                    log.error('Failed to create default canvas:', error);
                    hasTriedCreateForProjectRef.current = null;
                },
            }
        );
    }, [projectId, generalCanvases, isLoadingGeneral, activeCanvasId, activeCanvasType]);

    // 切换项目时清空画布并标记未加载，避免仍显示上一项目的画布
    useEffect(() => {
        setActiveCanvasId(initialAssetId ?? initialStoryboardId ?? null);
        setActiveCanvasType(initialAssetId ? 'asset' : initialStoryboardId ? 'storyboard' : 'main');
        setIsCanvasLoaded(false);
        setNodes([]);
        setEdges([]);
    }, [projectId, initialAssetId, initialStoryboardId, setNodes, setEdges]);

    // Initialization Logic (deps exclude assets/storyboards/generalCanvases/assetCanvas/storyboardCanvas to avoid re-runs on workspace/canvas list updates → max update depth on new project)
    useEffect(() => {
        const init = async () => {
            if (isCanvasLoaded) return;

            const key = getStorageKey(activeCanvasId, activeCanvasType);

            const gCanvases = generalCanvasesRef.current;
            const aCanvas = assetCanvasRef.current;
            const sCanvas = storyboardCanvasRef.current;

            // Determine which metadata to use based on canvas type (read from refs)
            let canvasMetadata = null;
            if (activeCanvasType === 'asset' && aCanvas) {
                canvasMetadata = aCanvas;
            } else if (activeCanvasType === 'storyboard' && sCanvas) {
                canvasMetadata = sCanvas;
            } else if (activeCanvasType === 'main' && gCanvases && activeCanvasId && typeof gCanvases.find === 'function') {
                canvasMetadata = gCanvases.find((c: { id: string }) => c.id === activeCanvasId);
            }

            try {
                // Check for recovery data first
                let recoveredState = null;
                if (activeCanvasId && errorRecovery.needsRecovery(activeCanvasId)) {
                    log.log('Recovery data found for canvas:', activeCanvasId);
                    const recoveryInfo = errorRecovery.getRecoveryInfo();
                    
                    if (recoveryInfo) {
                        log.log('Recovery info:', {
                            canvasId: recoveryInfo.canvasId,
                            errorMessage: recoveryInfo.errorMessage,
                            age: errorRecovery.getFormattedRecoveryAge(),
                            metadata: recoveryInfo.metadata
                        });

                        // Attempt to recover the canvas state
                        recoveredState = await errorRecovery.recoverCanvas(activeCanvasId);
                        
                        if (recoveredState) {
                            log.log('Successfully recovered canvas state');
                            
                            // Apply recovered state
                            if (recoveredState.nodes && recoveredState.nodes.length > 0) {
                                setNodes(recoveredState.nodes);
                                setEdges(recoveredState.edges || []);
                            }
                            if (recoveredState.history) {
                                setGenerationHistory(recoveredState.history);
                            }

                            // Clear recovery data after successful recovery
                            errorRecovery.clearRecoveryData();
                            
                            // Mark canvas as loaded and return early
                            setIsCanvasLoaded(true);
                            return;
                        } else {
                            log.warn('Failed to recover canvas state, falling back to normal load');
                        }
                    }
                }

                // Try load from Storage with metadata for caching
                const savedData = await loadCanvasStateFromStorage<{ nodes: AppNodeType[], edges: Edge[], history?: any[] }>(
                    key, 
                    projectId || undefined,
                    canvasMetadata || undefined
                );

                if (savedData) {
                    if (savedData.nodes && savedData.nodes.length > 0) {
                        setNodes(savedData.nodes);
                        setEdges(savedData.edges || []);
                    }
                    if (savedData.history) {
                        setGenerationHistory(savedData.history);
                    }
                }

                if (!savedData || !savedData.nodes || savedData.nodes.length === 0) {
                    // Asset/storyboard canvases are materialized by Canvas.useAutoWorkflow.
                    // Keeping this fallback empty prevents a single orphan info card from
                    // blocking the connected workflow graph on first load.
                    setNodes([]);
                    setEdges([]);
                }
            } catch (e) {
                log.error('Failed to load canvas state', e);
            } finally {
                setIsCanvasLoaded(true);
            }
        };

        init();
    }, [
        activeCanvasId,
        activeCanvasType,
        isCanvasLoaded,
        setNodes,
        setEdges,
        getStorageKey,
        projectId,
        setGenerationHistory,
        initialAssetId,
        initialStoryboardId,
    ]);

    // Determine current canvas metadata
    const currentCanvasMetadata = useMemo(() => {
        if (activeCanvasType === 'asset' && assetCanvas) {
            return assetCanvas;
        } else if (activeCanvasType === 'storyboard' && storyboardCanvas) {
            return storyboardCanvas;
        } else if (activeCanvasType === 'main' && generalCanvases && activeCanvasId && typeof generalCanvases.find === 'function') {
            return generalCanvases.find((c: { id: string }) => c.id === activeCanvasId);
        }
        return null;
    }, [activeCanvasType, activeCanvasId, assetCanvas, storyboardCanvas, generalCanvases]);

    return {
        activeCanvasId,
        setActiveCanvasId,
        activeCanvasType,
        setActiveCanvasType,
        isCanvasLoaded,
        setIsCanvasLoaded,
        currentCanvasMetadata
    };
};
