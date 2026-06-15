import React, { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Clock, Loader2, Trash2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils';
import { ProjectData } from '@/types';
import { DefaultService } from '@/lib/api';
import Link from 'next/link';
import { logger } from '@/lib/utils/logger';
import { SecureImage } from '@/components/common/SecureImage';
import { pixelClass } from '@/components/ui/pixel-primitives';

interface ProjectCardProps {
    project: ProjectData;
    viewMode: 'grid' | 'list';
    onDelete: (e: React.MouseEvent, id: string) => void;
    onUpdate?: (project: ProjectData) => void;
}

export function ProjectCard({ project: initialProject, viewMode, onDelete, onUpdate }: ProjectCardProps) {
    const [project, setProject] = useState(initialProject);
    const isInitializing = project.status === 'initializing';
    const storyboards = project.storyboards || [];
    const assets = project.assets || [];

    const coverImage = useMemo(() => {
        const storyboardImage = storyboards.flatMap((item) => item.imageUrls || []).find(Boolean);
        const assetImage = assets.flatMap((item) => item.imageUrls || (item.imageUrl ? [item.imageUrl] : [])).find(Boolean);
        return storyboardImage || assetImage || null;
    }, [assets, storyboards]);

    const updatedAt = useMemo(() => {
        const date = new Date(project.updated_at);
        if (Number.isNaN(date.getTime()) || date.getFullYear() < 2020) {
            return '暂无更新';
        }
        return date.toLocaleDateString();
    }, [project.updated_at]);
    
    // Poll for progress if initializing
    useEffect(() => {
        if (!isInitializing) return;
        
        const pollInterval = setInterval(async () => {
            try {
                const response = await DefaultService.getProject(project.id);
                const updated = (response as any).data as ProjectData;
                setProject(updated);
                
                // Notify parent of update
                if (onUpdate) {
                    onUpdate(updated);
                }
                
                // Stop polling if no longer initializing
                if (updated.status !== 'initializing') {
                    clearInterval(pollInterval);
                }
            } catch (error) {
                logger.error('Failed to poll project progress:', error);
            }
        }, 2000);
        
        return () => clearInterval(pollInterval);
    }, [isInitializing, project.id, onUpdate]);
    
    // Update when prop changes
    useEffect(() => {
        setProject(initialProject);
    }, [initialProject]);
    
    const CardWrapper = ({ children, className }: { children: React.ReactNode, className?: string }) => {
        if (isInitializing) {
             return <div className={cn("block opacity-80 cursor-not-allowed relative", className)}>{children}</div>;
        }
        return <Link href={`/project/${project.id}`} className={cn("block group", className)}>{children}</Link>;
    };

    const StatusBadge = () => {
        if (isInitializing && project.progress) {
            return (
                <div className="flex items-center gap-2">
                    {/* Circular Progress */}
                    <div className="relative w-8 h-8">
                        <svg className="w-full h-full transform -rotate-90">
                            <circle
                                cx="16"
                                cy="16"
                                r="14"
                                stroke="currentColor"
                                strokeWidth="2"
                                fill="none"
                                className="text-white/20"
                            />
                            <circle
                                cx="16"
                                cy="16"
                                r="14"
                                stroke="currentColor"
                                strokeWidth="2"
                                fill="none"
                                strokeDasharray={`${2 * Math.PI * 14}`}
                                strokeDashoffset={`${2 * Math.PI * 14 * (1 - project.progress.percentage / 100)}`}
                                className="text-primary transition-all duration-500"
                                strokeLinecap="round"
                            />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-[10px] font-bold text-foreground">
                                {project.progress.percentage}%
                            </span>
                        </div>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-xs text-primary font-medium">初始化中</span>
                        <span className="text-[10px] text-muted-foreground">{project.progress.message}</span>
                    </div>
                </div>
            );
        }
        
        if (isInitializing) {
            return (
                <div className="flex items-center gap-1.5 text-primary">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span className="text-xs">初始化中...</span>
                </div>
            );
        }
        
        return (
            <div className={`w-2 h-2 rounded-full ${project.status === 'active' ? 'bg-green-500' : 'bg-gray-500'}`} />
        );
    };

    const Thumbnail = ({ compact = false }: { compact?: boolean }) => (
        <div className={cn(
            "relative shrink-0 overflow-hidden bg-muted/40 transition-colors flex items-center justify-center",
            compact ? "w-40 h-full" : "h-full w-full"
        )}>
            {coverImage ? (
                <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]">
                    <SecureImage
                        src={coverImage}
                        alt={project.name}
                        className="h-full w-full object-cover"
                    />
                </div>
            ) : (
                <div className={cn("absolute inset-0", pixelClass.defaultCover)} />
            )}
            <div className="absolute inset-0 bg-black/35" />

            {!isInitializing && (
                <div className="absolute top-2 left-2 z-30">
                    <Button
                        variant="destructive"
                        size="icon"
                        className={cn("opacity-0 group-hover:opacity-100 transition-opacity", compact ? "h-6 w-6" : "h-7 w-7")}
                        onClick={(e) => {
                            e.preventDefault();
                            onDelete(e, project.id);
                        }}
                    >
                        <Trash2 className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
                    </Button>
                </div>
            )}
            
            {isInitializing && (
                <div className="absolute inset-0 z-40 bg-black/45 backdrop-blur-sm flex items-center justify-center">
                    {project.progress ? (
                        <StatusBadge />
                    ) : (
                        <Loader2 className={cn("animate-spin text-primary", compact ? "h-6 w-6" : "h-8 w-8")} />
                    )}
                </div>
            )}
        </div>
    );
    
    // 步骤名称中文映射
    const getStepLabel = (step: string): string => {
        const stepLabels: Record<string, string> = {
            'starting': '启动中',
            'analyzing': '分析文本',
            'summarizing_chapters': '总结章节',
            'extracting_characters': '提取角色',
            'extracting_scenes': '提取场景',
            'extracting_props': '提取道具',
            'generating_storyboards': '生成分镜',
            'processing_assets': '处理资产',
            'finalizing': '完成初始化',
        };
        return stepLabels[step] || step;
    };
    
    const ProgressDetails = () => {
        if (!isInitializing || !project.progress) return null;
        
        return (
            <div className="mt-2 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{getStepLabel(project.progress.current_step)}</span>
                    {project.progress.details && (
                        <span className="text-muted-foreground">
                            {project.progress.details.characters && `角色: ${project.progress.details.characters} `}
                            {project.progress.details.scenes && `场景: ${project.progress.details.scenes} `}
                            {project.progress.details.props && `道具: ${project.progress.details.props}`}
                        </span>
                    )}
                </div>
            </div>
        );
    };

    if (viewMode === 'list') {
        return (
            <CardWrapper>
                <Card className="flex flex-row h-28 overflow-hidden transition-colors border-border/40 hover:border-muted-foreground/30 bg-card/45 backdrop-blur-sm">
                    {/* Thumbnail */}
                    <Thumbnail compact />
                    
                    {/* Content */}
                    <div className="flex-1 p-3.5 flex flex-col justify-between">
                        <div className="flex justify-between items-start">
                            <div className="flex-1">
                                <h3 className="font-medium text-foreground transition-colors truncate">
                                    {project.name}
                                </h3>
                                {project.description && (
                                    <p className="text-sm text-muted-foreground mt-1 line-clamp-1">
                                        {project.description}
                                    </p>
                                )}
                            </div>
                        </div>
                        
                        <div className="space-y-2">
                            <div className="flex items-center text-xs text-muted-foreground gap-4">
                                <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    {updatedAt}
                                </span>
                                {/* 非初始化状态显示状态点 */}
                                {!isInitializing && <StatusBadge />}
                            </div>
                            {/* 初始化时不显示进度详情 */}
                            {!isInitializing && <ProgressDetails />}
                        </div>
                    </div>
                </Card>
            </CardWrapper>
        );
    }

    return (
        <CardWrapper>
            <Card className={cn("relative flex h-[204px] flex-col overflow-hidden rounded-[20px] p-2.5 transition-colors hover:border-white/24", pixelClass.surface)}>
                <div className="relative h-[128px] overflow-hidden rounded-[14px] bg-[#537bbd]">
                    {coverImage ? (
                        <>
                            <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.035]">
                                <SecureImage
                                    src={coverImage}
                                    alt={project.name}
                                    className="h-full w-full object-cover"
                                />
                            </div>
                            <div className="absolute inset-0 bg-black/10" />
                        </>
                    ) : (
                        <div className={cn("absolute inset-0", pixelClass.defaultCover)} />
                    )}
                </div>

                <div className="mt-3 flex min-h-0 flex-1 flex-col justify-between px-1 pb-0.5">
                    <div className="flex min-w-0 items-center justify-between gap-3">
                        <h3 className="truncate text-sm font-semibold leading-tight text-white">{project.name}</h3>
                        <span className="shrink-0 text-xs font-medium text-zinc-500">{updatedAt}</span>
                    </div>
                    <div className="mt-2 flex h-8 items-center justify-between rounded-lg bg-black/55 px-3 text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
                        <span className="truncate">像哪一类片子</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-400" />
                    </div>
                </div>
            </Card>
        </CardWrapper>
    );
}
