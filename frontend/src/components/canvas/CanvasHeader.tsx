import React from 'react';
import Link from 'next/link';
import { cn } from '@/utils';

interface CanvasHeaderProps {
    title?: React.ReactNode;
    children?: React.ReactNode;
    rightContent?: React.ReactNode;
    className?: string;
}

export const CanvasHeader = ({ title = 'Pixel', children, rightContent, className }: CanvasHeaderProps) => {
    return (
        <header className={cn(
            "pointer-events-none absolute left-0 right-0 top-0 z-50 flex h-24 items-center justify-between px-8",
            className
        )}>
            {/* Left: Logo */}
            <div className="pointer-events-auto flex min-w-[260px] items-center gap-3">
                <Link href="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
                    <div className="relative h-10 w-10">
                        <span className="absolute left-1 top-2 h-7 w-4 rounded-full bg-cyan-300/90" />
                        <span className="absolute left-3 top-1 h-8 w-4 rotate-45 rounded-full bg-lime-300/90" />
                        <span className="absolute left-5 top-2 h-7 w-4 rotate-[105deg] rounded-full bg-violet-400/90" />
                        <span className="absolute left-2 top-5 h-6 w-4 rotate-[150deg] rounded-full bg-fuchsia-400/90" />
                    </div>
                    <div className="min-w-0">
                        <div className="truncate text-xl font-semibold leading-6 tracking-[-0.03em] text-white drop-shadow-md">{title}</div>
                        <div className="text-sm font-medium leading-5 text-zinc-500">已保存到云端</div>
                    </div>
                </Link>
            </div>

            {/* Center: Children (Save Status) - Absolutely Centered */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-auto">
                {children}
            </div>

            {/* Right: Content (Close Button) */}
            <div className="pointer-events-auto flex min-w-[260px] items-center justify-end">
                {rightContent}
            </div>
        </header>
    );
};
