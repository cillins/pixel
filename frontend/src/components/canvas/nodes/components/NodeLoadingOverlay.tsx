'use client';

import React from 'react';
import { AudioLines, Image as ImageIcon, Sparkles, Video } from 'lucide-react';
import { cn } from '@/utils';

const ACCENT_CLASSES: Record<string, { text: string; rgb: string }> = {
    amber:   { text: 'text-amber-300/80',   rgb: '251 191 36' },
    blue:    { text: 'text-blue-300/80',    rgb: '96 165 250' },
    cyan:    { text: 'text-cyan-300/80',    rgb: '34 211 238' },
    emerald: { text: 'text-emerald-300/80', rgb: '52 211 153' },
    fuchsia: { text: 'text-fuchsia-300/80', rgb: '232 121 249' },
    indigo:  { text: 'text-indigo-300/80',  rgb: '129 140 248' },
    pink:    { text: 'text-pink-300/80',    rgb: '244 114 182' },
    purple:  { text: 'text-purple-300/80',  rgb: '192 132 252' },
    rose:    { text: 'text-rose-300/80',    rgb: '251 113 133' },
};

export type NodeLoadingAccent = keyof typeof ACCENT_CLASSES;

/** 节点内统一的生成等待态：整张卡片使用点阵与光影扫过，避免默认 spinner 的廉价感。 */
export function NodeLoadingOverlay({
    message = '生成中...',
    accent = 'cyan',
    kind = 'process',
}: {
    message?: string;
    accent?: NodeLoadingAccent;
    kind?: 'image' | 'video' | 'audio' | 'process';
}) {
    const classes = ACCENT_CLASSES[accent] ?? ACCENT_CLASSES.cyan;
    const Icon =
        kind === 'image' ? ImageIcon :
        kind === 'video' ? Video :
        kind === 'audio' ? AudioLines :
        Sparkles;
    return (
        <div
            className="absolute inset-0 z-20 overflow-hidden rounded-[inherit] border border-white/10 bg-zinc-950/80"
            style={{ '--pixel-loading-accent': classes.rgb } as React.CSSProperties}
        >
            <div className="pixel-loading-surface" />
            <div className="pixel-loading-vignette absolute inset-0" />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <div
                    className={cn(
                        'flex h-16 w-16 items-center justify-center rounded-[22px]',
                        'border border-white/[0.12] bg-black/[0.18] text-white/[0.32] shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur-[1px]'
                    )}
                >
                    <Icon size={30} strokeWidth={1.7} />
                </div>
                <span className={cn('text-[11px] font-medium tracking-wide', classes.text)}>
                    {message}
                </span>
            </div>
        </div>
    );
}
