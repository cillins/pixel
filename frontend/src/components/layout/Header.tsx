'use client';

import React from 'react';
import Link from 'next/link';
import { Bell, Blocks, Download, Home, MonitorPlay, Sparkles, Trophy } from 'lucide-react';
import { UserAvatar } from '@/components/canvas/UserAvatar';

export function Header() {

  return (
    <header className="sticky top-0 z-50 h-20 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1920px] items-center justify-between px-8">
        {/* Left: Logo & Navigation */}
        <div className="flex min-w-[260px] items-center gap-3">
          <Link href="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
            <div className="relative h-9 w-9">
              <span className="absolute left-1 top-2 h-6 w-4 rounded-full bg-cyan-300/90 blur-[0.2px]" />
              <span className="absolute left-3 top-1 h-7 w-4 rotate-45 rounded-full bg-lime-300/90 blur-[0.2px]" />
              <span className="absolute left-4 top-2 h-7 w-4 rotate-[105deg] rounded-full bg-violet-400/90 blur-[0.2px]" />
              <span className="absolute left-2 top-4 h-6 w-4 rotate-[150deg] rounded-full bg-fuchsia-400/90 blur-[0.2px]" />
            </div>
            <span className="text-xl font-semibold tracking-[-0.02em] text-white">Pixel</span>
          </Link>
          <Download className="hidden h-4 w-4 text-muted-foreground md:block" />
        </div>

        <nav className="hidden items-center gap-3 text-base font-semibold text-muted-foreground lg:flex">
          <Link href="/" className="flex h-12 items-center gap-2 rounded-full px-5 transition-colors hover:text-white">
            <Home className="h-5 w-5" />
            主页
          </Link>
          <Link href="/" className="flex h-12 items-center gap-2 rounded-full border border-white/10 bg-white/[0.055] px-5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            <Blocks className="h-5 w-5" />
            工作空间
          </Link>
          <Link href="/" className="flex h-12 items-center gap-2 rounded-full px-5 transition-colors hover:text-white">
            <MonitorPlay className="h-5 w-5" />
            Pixel TV
          </Link>
          <Link href="/" className="flex h-12 items-center gap-2 rounded-full px-5 transition-colors hover:text-white">
            <Trophy className="h-5 w-5" />
            竞技场
          </Link>
        </nav>

        {/* Right: User Avatar */}
        <div className="flex min-w-[260px] items-center justify-end gap-4">
          <Link href="/" className="hidden text-base font-semibold text-muted-foreground transition-colors hover:text-white xl:block">
            价格方案
          </Link>
          <button className="hidden h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-white md:flex">
            <Bell className="h-5 w-5" />
          </button>
          <button className="hidden h-10 items-center gap-2 rounded-full bg-primary/85 px-4 text-sm font-semibold text-white transition-colors hover:bg-primary md:flex">
            <Sparkles className="h-4 w-4" />
            免费体验
          </button>
          <UserAvatar />
        </div>
      </div>
    </header>
  );
}
