'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, Blocks, Download, Home, MonitorPlay, Trophy } from 'lucide-react';
import { UserAvatar } from '@/components/canvas/UserAvatar';
import { cn } from '@/utils';
import { PixelLogo, pixelClass } from '@/components/ui/pixel-primitives';

export function Header() {
  const pathname = usePathname();
  const navItems = [
    { href: '/home', label: '主页', icon: Home, active: pathname === '/home' },
    { href: '/', label: '工作空间', icon: Blocks, active: pathname === '/' },
    { href: '/taptv', label: 'TapTV', icon: MonitorPlay, active: pathname === '/taptv' },
    { href: '/arena', label: '竞技场', icon: Trophy, active: pathname === '/arena' },
  ];

  return (
    <header className="sticky top-0 z-50 h-16 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-full max-w-[1760px] items-center justify-between px-6">
        {/* Left: Logo & Navigation */}
        <div className="flex min-w-[220px] items-center gap-2.5">
          <Link href="/" className="flex items-center gap-3 transition-opacity hover:opacity-80">
            <PixelLogo />
          </Link>
          <Download className="hidden h-4 w-4 text-muted-foreground md:block" />
        </div>

        <nav className="hidden items-center gap-2 text-sm font-semibold text-muted-foreground lg:flex">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-full px-4 transition-colors hover:text-white",
                  item.active && pixelClass.controlActive
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: User Avatar */}
        <div className="flex min-w-[220px] items-center justify-end gap-3">
          <Link href="/" className="hidden text-sm font-semibold text-muted-foreground transition-colors hover:text-white xl:block">
            价格方案
          </Link>
          <button className="hidden h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-white md:flex">
            <Bell className="h-4 w-4" />
          </button>
          <UserAvatar />
        </div>
      </div>
    </header>
  );
}
