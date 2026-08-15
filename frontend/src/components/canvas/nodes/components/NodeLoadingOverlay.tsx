'use client';

import React from 'react';

const ACCENT_CLASSES: Record<string, { rgb: string }> = {
    amber:   { rgb: '251 191 36' },
    blue:    { rgb: '96 165 250' },
    cyan:    { rgb: '34 211 238' },
    emerald: { rgb: '52 211 153' },
    fuchsia: { rgb: '232 121 249' },
    indigo:  { rgb: '129 140 248' },
    pink:    { rgb: '244 114 182' },
    purple:  { rgb: '192 132 252' },
    rose:    { rgb: '251 113 133' },
};

export type NodeLoadingAccent = keyof typeof ACCENT_CLASSES;

/** 节点内统一的生成等待态：使用缓慢流动的模糊色场模拟内容逐渐显影。 */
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
    return (
        <div
            className="absolute inset-0 z-20 overflow-hidden rounded-[inherit] border border-white/10 bg-[#171719]"
            style={{ '--pixel-loading-accent': classes.rgb } as React.CSSProperties}
            data-loading-kind={kind}
            role="status"
            aria-live="polite"
        >
            <div className="pixel-loading-surface" />
            <div className="pixel-loading-vignette absolute inset-0" />
            <span className="absolute left-5 top-4 z-10 text-[13px] font-medium text-white/[0.72]">
                {message}
            </span>
        </div>
    );
}
