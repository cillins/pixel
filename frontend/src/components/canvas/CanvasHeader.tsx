import React from 'react';
import Link from 'next/link';
import { cn } from '@/utils';
import { PixelLogo } from '@/components/ui/pixel-primitives';

interface CanvasHeaderProps {
    title?: React.ReactNode;
    children?: React.ReactNode;
    rightContent?: React.ReactNode;
    className?: string;
}

export const CanvasHeader = ({ title = 'Pixel', children, rightContent, className }: CanvasHeaderProps) => {
    return (
        <header className={cn(
            "pointer-events-none absolute left-0 right-0 top-0 z-50 flex h-[72px] items-center justify-between px-6",
            className
        )}>
            {/* Left: Logo */}
            <div className="pointer-events-auto flex min-w-[220px] items-center gap-2.5">
                <Link href="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
                    <PixelLogo showText={false} />
                    <div className="min-w-0">
                        <div className="truncate text-lg font-semibold leading-5 tracking-[-0.03em] text-white drop-shadow-md">{title}</div>
                        <div className="text-xs font-medium leading-4 text-zinc-500">已保存到云端</div>
                    </div>
                </Link>
            </div>

            {/* Center: Children (Save Status) - Absolutely Centered */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
                {children}
            </div>

            {/* Right: Content (Close Button) */}
            <div className="pointer-events-auto flex min-w-[220px] items-center justify-end">
                {rightContent}
            </div>
        </header>
    );
};
