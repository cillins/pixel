'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/store/authStore';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, User, Settings, ShieldCheck } from 'lucide-react';
import { PixelLogo, pixelClass } from '@/components/ui/pixel-primitives';
import { cn } from '@/utils';

export function AdminHeader() {
  const router = useRouter();
  const { user, logout } = useAuthStore();

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <header className="h-[72px] shrink-0 border-b border-white/8 bg-[#121213]/88 px-8 backdrop-blur-xl">
      {/* Logo / Left */}
      <div className="flex h-full items-center justify-between">
        <Link href="/admin/dashboard" className="flex items-center gap-3">
          <PixelLogo markClassName="h-9 w-9" textClassName="text-[21px]" />
          <span className="rounded-full border border-white/10 bg-white/[0.055] px-3 py-1 text-xs font-medium text-zinc-400">
            管理后台
          </span>
        </Link>

        {/* Right Side - User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger className={cn("flex items-center gap-3 rounded-full px-2.5 py-1.5 outline-none", pixelClass.control)}>
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.07] text-zinc-200">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="text-right hidden sm:block">
              <p className="max-w-[150px] truncate text-sm font-medium text-white">{user?.username}</p>
              <p className="text-[11px] text-zinc-500">
                {user?.isSuperuser ? '超级管理员' : '管理员'}
              </p>
            </div>
            <Avatar className="h-8 w-8 border border-white/15">
              <AvatarImage src={user?.avatarUrl} alt={user?.username} />
              <AvatarFallback className="bg-white text-xs font-bold text-black">{getInitials(user?.username || 'A')}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60 rounded-2xl border-white/12 bg-[#202020] p-2 text-zinc-200 shadow-2xl">
            <DropdownMenuLabel className="px-3 py-2 text-xs text-zinc-500">我的账户</DropdownMenuLabel>
            <DropdownMenuSeparator className="bg-white/8" />
            <DropdownMenuItem asChild>
              <a href="/settings" className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm focus:bg-white/8">
                <User className="h-4 w-4" />
                个人设置
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="/admin/settings" className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm focus:bg-white/8">
                <Settings className="h-4 w-4" />
                系统设置
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="bg-white/8" />
            <DropdownMenuItem onClick={handleLogout} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 focus:bg-red-500/10 focus:text-red-300">
              <LogOut className="h-4 w-4" />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

export default AdminHeader;
