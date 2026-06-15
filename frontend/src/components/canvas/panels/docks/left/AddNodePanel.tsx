import React from 'react';
import { AudioLines, Box, ImageIcon, ListVideo, Music2, Palette, Type, Upload, Video, X } from 'lucide-react';
import { AppNodeData, NodeType } from '../../../types/node';
import { PixelIconButton, pixelClass } from '@/components/ui/pixel-primitives';
import { cn } from '@/utils';

interface AddNodePanelProps {
    onClose: () => void;
    onAddNode: (type: NodeType, data?: Partial<AppNodeData>) => void;
}

export const AddNodePanel = ({ onClose, onAddNode }: AddNodePanelProps) => {
    const nodeOptions: Array<{
        key: string;
        type: NodeType;
        label: string;
        description?: string;
        section?: string;
        badge?: string;
        icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
        data?: Partial<AppNodeData>;
    }> = [
        { key: NodeType.PROMPT_INPUT, type: NodeType.PROMPT_INPUT, label: '文本', description: '脚本、广告词、品牌文案', icon: Type },
        { key: NodeType.IMAGE_GENERATOR, type: NodeType.IMAGE_GENERATOR, label: '图片', icon: ImageIcon },
        { key: NodeType.VIDEO_GENERATOR, type: NodeType.VIDEO_GENERATOR, label: '视频', icon: Video },
        { key: NodeType.AUDIO_GENERATOR, type: NodeType.AUDIO_GENERATOR, label: '音频', icon: AudioLines, data: { generationType: 'audio' } },
        { key: `${NodeType.PROMPT_GENERATOR}-world`, type: NodeType.PROMPT_GENERATOR, label: '3D 世界', badge: 'Beta', icon: Box, data: { title: '3D 世界' } },
        { key: `${NodeType.VIDEO_ANALYZER}-playlist`, section: '辅助工具', type: NodeType.VIDEO_ANALYZER, label: '播放列表', badge: 'Beta', icon: ListVideo, data: { title: '播放列表' } },
        { key: NodeType.IMAGE_EDITOR, type: NodeType.IMAGE_EDITOR, label: '图片编辑器', icon: Palette },
        { key: `${NodeType.IMAGE_GENERATOR}-upload`, section: '添加资源', type: NodeType.IMAGE_GENERATOR, label: '上传', icon: Upload, data: { title: '上传资源' } },
        { key: `${NodeType.AUDIO_GENERATOR}-music`, type: NodeType.AUDIO_GENERATOR, label: '音乐', icon: Music2, data: { generationType: 'music', title: '音乐节点' } },
    ];

    let lastSection = '';

    return (
        <>
            <div className="flex items-center gap-3 px-3.5 pb-2.5 pt-3.5">
                <PixelIconButton
                    onClick={onClose}
                    className="h-8 w-8 bg-white/8 text-zinc-400 hover:bg-white/12"
                >
                    <X size={16} />
                </PixelIconButton>
                <span className="text-xs font-semibold text-zinc-500">
                    添加节点
                </span>
            </div>
            <div className="flex-1 overflow-y-auto px-2.5 pb-3.5 custom-scrollbar">
                {nodeOptions.map((option) => {
                    const ItemIcon = option.icon;
                    const section = option.section || '';
                    const shouldRenderSection = section && section !== lastSection;
                    lastSection = section || lastSection;

                    return (
                        <React.Fragment key={option.key}>
                        {shouldRenderSection && (
                            <div className="px-1 pb-1 pt-3 text-xs font-semibold text-zinc-500">
                                {section}
                            </div>
                        )}
                        <button 
                            onClick={(e) => { e.stopPropagation(); onAddNode(option.type, option.data); onClose(); }} 
                            data-testid={`add-node-${String(option.key).toLowerCase()}`}
                            className={cn("group mb-1.5 flex min-h-[56px] w-full items-center gap-2.5 rounded-xl border border-transparent px-2.5 text-left text-sm text-foreground transition-colors", "hover:bg-white/[0.055]")}
                        >
                            <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-zinc-300 transition-colors group-hover:bg-white/12 group-hover:text-white", pixelClass.control)}>
                                <ItemIcon size={18} strokeWidth={2.1} />
                            </div> 
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                    <span className="text-sm font-semibold text-zinc-200">{option.label}</span>
                                    {option.badge && (
                                        <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300", pixelClass.control)}>
                                            {option.badge}
                                        </span>
                                    )}
                                </div>
                                {option.description && (
                                    <div className="mt-0.5 truncate text-xs font-medium text-zinc-500">{option.description}</div>
                                )}
                            </div>
                        </button>
                        </React.Fragment>
                    );
                })}
            </div>
        </>
    );
};
