'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
    Plus, RotateCcw, History, 
    Box, Layers, Settings,
    Trash2, Pencil, Clapperboard
} from 'lucide-react';
import { AppNodeData, NodeType } from '../../types/node';
import { Asset, Storyboard, Episode } from '@/types';
import { cn } from '@/utils';
import { useHoverPanel } from '../../hooks/useHoverPanel';
import { useUIStore } from '@/lib/store/uiStore';
import { PixelIconButton, pixelClass } from '@/components/ui/pixel-primitives';

// Sub-components
import { LibraryPanel } from './left/LibraryPanel';
import { StoryboardPanel } from './left/StoryboardPanel';
import { HistoryPanel } from './left/HistoryPanel';
import { AddNodePanel } from './left/AddNodePanel';

interface SidebarDockProps {
    onAddNode: (type: NodeType, data?: Partial<AppNodeData>) => void;
    onUndo: () => void;
    
    // History Props
    assetHistory: any[];
    projectAssets?: Asset[];
    projectStoryboards?: Storyboard[];
    projectEpisodes?: Episode[];
    sourceContext?: { id: string, type: 'asset' | 'storyboard' } | null;
    onHistoryItemClick: (item: any) => void;
    onDeleteAsset: (id: string) => void;
    onDeleteProjectAsset?: (id: string) => void;
    onRenameAsset?: (id: string, newName: string) => void;
    onAddToLibrary?: (item: any) => void;
    
    onOpenProjectDetails: () => void;
    
    // Clear
    onClear: () => void;
}

export const Sidebar = ({
    onAddNode,
    onUndo,
    assetHistory,
    onHistoryItemClick,
    onDeleteAsset,
    onDeleteProjectAsset,
    onRenameAsset,
    onAddToLibrary,
    projectAssets,
    projectStoryboards,
    projectEpisodes,
    sourceContext,
    onOpenProjectDetails,
}: SidebarDockProps) => {
    const openSettings = useUIStore((state) => state.openSettings);
    const { 
        activePanel, 
        setActivePanel, 
        togglePanel,
        closeImmediately
    } = useHoverPanel<'history' | 'workflow' | 'add' | 'library' | 'storyboard'>();

    const [contextMenu, setContextMenu] = useState<{ visible: boolean, x: number, y: number, id: string, type: 'workflow' | 'history' | 'library' } | null>(null);

    // Track last active panel to prevent content flashing during close animation
    const lastActivePanelRef = useRef<string | null>(null);
    useEffect(() => {
        if (activePanel) {
            lastActivePanelRef.current = activePanel;
        }
    }, [activePanel]);

    // Close context menu on global click
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            setContextMenu(null);
            
            // Auto close sidebar if clicking outside (optional, but good UX for click-based)
            const target = e.target as HTMLElement;
            if (!target.closest('.sidebar-dock') && !target.closest('.sidebar-panel')) {
                 closeImmediately();
            }
        };
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, [closeImmediately]);

    const renderPanelContent = () => {
        const targetPanel = activePanel || lastActivePanelRef.current;

        if (targetPanel === 'library') {
            return (
                <LibraryPanel 
                    projectAssets={projectAssets} 
                    projectStoryboards={projectStoryboards}
                    onAddToCanvas={onAddToLibrary || (() => {})}
                    onHistoryItemClick={onHistoryItemClick}
                    onContextMenu={(e, item) => {
                        e.preventDefault();
                        setContextMenu({
                            visible: true,
                            x: e.clientX,
                            y: e.clientY,
                            id: item.id,
                            type: 'library'
                        });
                    }}
                    onClose={() => setActivePanel(null)}
                />
            );
        }

        if (targetPanel === 'storyboard') {
            return (
                <StoryboardPanel 
                    projectStoryboards={projectStoryboards}
                    projectEpisodes={projectEpisodes}
                    onAddToCanvas={onAddToLibrary || (() => {})}
                    onHistoryItemClick={onHistoryItemClick}
                    onClose={() => setActivePanel(null)}
                />
            );
        }

        if (targetPanel === 'history') {
            return (
                <HistoryPanel 
                    history={assetHistory} 
                    onRestore={onHistoryItemClick} 
                    onDelete={(id) => {
                        // Handle history deletion if needed
                    }}
                    onClose={() => setActivePanel(null)}
                />
            );
        }

        // Only render AddNodePanel if explicitly 'add'
        if (targetPanel === 'add') {
            return <AddNodePanel onAddNode={onAddNode} onClose={() => setActivePanel(null)} />;
        }

        return null;
    };

    return (
        <>
            {/* Left Vertical Dock */}
            <div 
                className={cn("sidebar-dock fixed left-5 top-1/2 z-50 flex -translate-y-1/2 flex-col items-center gap-2.5 rounded-full p-1.5 animate-in slide-in-from-left-10 duration-500 ease-spring", pixelClass.surfaceOverlay)}
            >
                {/* Add Node (Main Action) */}
                <div className="relative group flex items-center justify-center">
                    <PixelIconButton
                        onClick={() => togglePanel('add')}
                        data-testid="canvas-add-node-toggle"
                        className={cn(
                            "h-10 w-10 shadow-lg transition-all duration-300",
                            activePanel === 'add' ? "rotate-45 bg-[#3a3a3c] text-zinc-400" : "bg-white text-black hover:scale-105"
                        )}
                    >
                        <Plus size={20} strokeWidth={2.4} />
                    </PixelIconButton>
                    {/* Tooltip */}
                    <div className={cn("absolute left-full ml-3 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md opacity-0 transition-opacity pointer-events-none group-hover:opacity-100", pixelClass.tooltip)}>
                        添加节点
                    </div>
                </div>

                {([
                    { id: 'library', icon: Box, tooltip: '素材库' },
                    { id: 'storyboard', icon: Clapperboard, tooltip: '分镜库' },
                    { id: 'history', icon: History, tooltip: '历史记录' },
                ] as const).map(item => (
                    <div key={item.id} className="relative group flex items-center justify-center">
                        <PixelIconButton
                            onClick={() => togglePanel(item.id)}
                            active={activePanel === item.id}
                            className="relative h-9 w-9"
                        >
                            <item.icon size={18} strokeWidth={2.2} />
                        </PixelIconButton>
                        <div className={cn("absolute left-full ml-3 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-md opacity-0 transition-opacity pointer-events-none group-hover:opacity-100", pixelClass.tooltip)}>
                            {item.tooltip}
                        </div>
                    </div>
                ))}

                {/* Undo */}
                <div className="relative group">
                    <PixelIconButton
                        onClick={onUndo}
                        className="h-9 w-9 active:-rotate-45"
                    >
                        <RotateCcw size={18} strokeWidth={2.2} />
                    </PixelIconButton>
                    <div className={cn("absolute left-full ml-4 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded opacity-0 transition-opacity pointer-events-none group-hover:opacity-100", pixelClass.tooltip)}>
                        撤销
                    </div>
                </div>

                {/* Settings */}
                <div className="relative group">
                    <PixelIconButton
                        onClick={() => openSettings()}
                        className="h-9 w-9"
                    >
                        <Settings size={18} strokeWidth={2.2} />
                    </PixelIconButton>
                    <div className={cn("absolute left-full ml-4 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded opacity-0 transition-opacity pointer-events-none group-hover:opacity-100", pixelClass.tooltip)}>
                        设置
                    </div>
                </div>
                
                {/* Project Details */}
                <div className="relative group">
                    <PixelIconButton
                        onClick={onOpenProjectDetails}
                        className="h-10 w-10 bg-white/10 text-zinc-400 hover:bg-white/20"
                    >
                        <Layers size={19} strokeWidth={2.2} />
                    </PixelIconButton>
                    <div className={cn("absolute left-full ml-4 top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded opacity-0 transition-opacity pointer-events-none group-hover:opacity-100", pixelClass.tooltip)}>
                        项目详情
                    </div>
                </div>
            </div>

            {/* Slide-out Panel */}
            <div 
                className={cn(
                    `sidebar-panel fixed left-[78px] top-1/2 z-40 flex h-[64vh] max-h-[680px] w-[272px] -translate-y-1/2 flex-col overflow-hidden rounded-2xl transition-all duration-500 ease-spring`,
                    pixelClass.surfaceOverlay,
                    activePanel ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-10 pointer-events-none"
                )}
                onMouseDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
            >
                {renderPanelContent()}
            </div>

            {/* Context Menu */}
            {contextMenu && contextMenu.visible && (
                <div 
                    className="fixed z-[10000] w-32 bg-black/80 backdrop-blur-xl border border-white/10 rounded-lg shadow-2xl overflow-hidden py-1 animate-in fade-in zoom-in-95 duration-200"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                >
                    {contextMenu.type === 'history' && (
                        <button 
                            className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-white/10 flex items-center gap-2 transition-colors"
                            onClick={(e) => {
                                e.stopPropagation();
                                onDeleteAsset(contextMenu.id);
                                setContextMenu(null);
                            }}
                        >
                            <Trash2 size={12} />
                            删除记录
                        </button>
                    )}
                    {contextMenu.type === 'library' && (() => {
                        // Resolve ID for sub-items (e.g. in Detail View)
                        let targetId = contextMenu.id;
                        let asset = projectAssets?.find(a => a.id === targetId);
                        
                        if (!asset && projectAssets) {
                            // Try resolving derived ID from LibraryPanel suffixes (-main, -img-N, -vid-N)
                            const match = targetId.match(/(.*)-(?:main|img-\d+|vid-\d+)$/);
                            if (match) {
                                targetId = match[1];
                                asset = projectAssets.find(a => a.id === targetId);
                            }
                        }

                        return (
                            <>
                                <button 
                                    className="w-full text-left px-3 py-1.5 text-xs text-white hover:bg-white/10 flex items-center gap-2 transition-colors"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (asset) {
                                            const newName = window.prompt("重命名素材", asset.name);
                                            if (newName && newName.trim() !== "") {
                                                onRenameAsset?.(targetId, newName.trim());
                                            }
                                        }
                                        setContextMenu(null);
                                    }}
                                >
                                    <Pencil size={12} />
                                    重命名
                                </button>
                                <button 
                                    className="w-full text-left px-3 py-1.5 text-xs text-red-400 hover:bg-white/10 flex items-center gap-2 transition-colors"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDeleteProjectAsset?.(targetId);
                                        setContextMenu(null);
                                    }}
                                >
                                    <Trash2 size={12} />
                                    删除素材
                                </button>
                            </>
                        );
                    })()}
                </div>
            )}
        </>
    );
};
