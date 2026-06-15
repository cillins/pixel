'use client';

import React, { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, Settings, LogOut, LogIn, X, Shield, ChevronDown, Globe, Gift, HelpCircle, Plus, Users, WalletCards } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Progress } from '@/components/ui/progress';
import { useAuthStore } from '@/lib/store/authStore';
import { getAccessToken } from '@/lib/auth/tokenManager';
import { useUpload } from '@/lib/hooks/useUpload';
import { getAvatarUploadUrl } from '@/lib/api/urls';
import { toast } from 'sonner';
import { logger } from '@/lib/utils/logger';
import { useUIStore } from '@/lib/store/uiStore';

export function UserAvatar() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading, logout, fetchSession, updateAvatar } = useAuthStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showProgress, setShowProgress] = useState(false);

  const { progress, isUploading, upload, cancel } = useUpload({
    onSuccess: (data: unknown) => {
      const payload = data && typeof data === 'object' && 'data' in data && data.data && typeof data.data === 'object' && 'avatarUrl' in data.data
        ? (data.data as { avatarUrl?: string })
        : null;
      if (payload?.avatarUrl) updateAvatar(payload.avatarUrl);
      toast.success('头像更新成功');
      setShowProgress(false);
    },
    onError: (error) => {
      toast.error('头像上传失败');
      logger.error('Avatar upload error:', error);
      setShowProgress(false);
    },
    onCancel: () => {
      toast.info('上传已取消');
      setShowProgress(false);
    },
  });

  // Fetch user info on mount if authenticated
  useEffect(() => {
    if (isAuthenticated && !user) {
      fetchSession();
    }
  }, [isAuthenticated, user, fetchSession]);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  // Get user initials for avatar
  const getInitials = () => {
    if (user?.username) {
      return user.username.charAt(0).toUpperCase();
    }
    return 'U';
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('请选择图片文件');
      return;
    }

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('文件大小不能超过 5MB');
      return;
    }

    setShowProgress(true);
    const token = getAccessToken();
    if (!user?.id) {
      toast.error('用户未登录');
      return;
    }
    await upload(file, {
      endpoint: getAvatarUploadUrl(user.id),
      onProgress: () => {},
    });

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCancelUpload = () => {
    cancel();
    setShowProgress(false);
  };

  // Not authenticated - show login button
  if (!isAuthenticated) {
    return (
      <Link
        href="/login"
        className="relative w-9 h-9 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 border border-white/10 shadow-lg flex items-center justify-center overflow-hidden hover:ring-2 hover:ring-white/20 transition-all outline-none group"
      >
        <LogIn className="h-4 w-4 text-white group-hover:scale-110 transition-transform" />
      </Link>
    );
  }

  return (
    <>
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/jpeg,image/png,image/jpg"
        onChange={handleFileChange}
      />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="group flex h-9 items-center gap-2 rounded-full border border-white/10 bg-white/[0.055] py-1 pl-1 pr-2.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] outline-none transition-all hover:border-white/20 hover:bg-white/[0.08]">
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-zinc-800 ring-1 ring-white/10">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-white transition-transform group-hover:scale-110">
                  {getInitials()}
                </span>
              )}
            </span>
            <span className="hidden max-w-[110px] truncate text-xs font-semibold text-muted-foreground xl:block">
              {user?.username || 'User'}
            </span>
            <ChevronDown className="hidden h-4 w-4 text-muted-foreground xl:block" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-[300px] rounded-2xl border-white/15 bg-[#1e1e1f]/95 p-3 text-white shadow-2xl backdrop-blur-xl" align="end" forceMount>
          <DropdownMenuLabel className="p-1.5 font-normal">
            <div className="flex items-center gap-3">
              <button onClick={handleAvatarClick} className="relative h-12 w-12 overflow-hidden rounded-full bg-white text-black ring-1 ring-white/20">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt={user.username} className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full w-full items-center justify-center text-sm font-black">{getInitials()}</span>
                )}
              </button>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold leading-6 text-white">{user?.username || 'User'}</p>
                <p className="truncate text-sm font-medium leading-5 text-zinc-500">{user?.email || ''}</p>
              </div>
            </div>
          </DropdownMenuLabel>
          <div className="my-3 rounded-xl bg-white/[0.055] p-3">
            <div className="mb-2 flex items-center gap-3 text-base font-semibold">
              <WalletCards className="h-5 w-5 text-zinc-300" />
              <span>200</span>
              <span className="rounded-md bg-white/10 px-2 py-0.5 text-xs font-bold text-sky-400">FREE</span>
            </div>
            <div className="flex items-center justify-between text-sm font-semibold text-sky-400">
              <span>无额度限制</span>
              <span>∞</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-full rounded-full bg-sky-400" />
            </div>
          </div>
          <DropdownMenuGroup>
            {showProgress ? (
              <div className="px-2 py-1.5">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-gray-400">上传中...</span>
                  <button
                    onClick={handleCancelUpload}
                    className="text-xs text-red-400 hover:text-red-300 flex items-center gap-0.5"
                  >
                    <X className="h-3 w-3" />
                    取消
                  </button>
                </div>
                <Progress value={progress} size="sm" showLabel />
              </div>
            ) : null}
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg text-sky-400 focus:bg-white/10 focus:text-sky-300" disabled={isUploading}>
              <Plus className="mr-3 h-4 w-4" />
              <span>创建团队</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-2 bg-white/10" />
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white" disabled>
              <User className="mr-3 h-4 w-4" />
              <span>个人主页</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white" disabled>
              <Globe className="mr-3 h-4 w-4" />
              <span>简体中文</span>
              <ChevronDown className="ml-auto h-4 w-4 -rotate-90 text-zinc-500" />
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white" disabled>
              <Gift className="mr-3 h-4 w-4" />
              <span>赚取积分</span>
              <ChevronDown className="ml-auto h-4 w-4 -rotate-90 text-zinc-500" />
            </DropdownMenuItem>
            <DropdownMenuItem
              className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white"
              onClick={() => useUIStore.getState().openSettings()}
            >
              <Settings className="mr-3 h-4 w-4" />
              <span>账户管理</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-2 bg-white/10" />
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white" disabled>
              <Users className="mr-3 h-4 w-4" />
              <span>合作中心</span>
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white" disabled>
              <HelpCircle className="mr-3 h-4 w-4" />
              <span>帮助中心</span>
              <ChevronDown className="ml-auto h-4 w-4 -rotate-90 text-zinc-500" />
            </DropdownMenuItem>
            {user?.isSuperuser && (
              <DropdownMenuItem
                className="h-10 cursor-pointer rounded-lg focus:bg-white/10 focus:text-white"
                onClick={() => router.push('/admin')}
              >
                <Shield className="mr-3 h-4 w-4" />
                <span>管理后台</span>
              </DropdownMenuItem>
            )}
          </DropdownMenuGroup>
          <DropdownMenuSeparator className="my-2 bg-white/10" />
          <DropdownMenuItem
            className="h-10 cursor-pointer rounded-lg text-red-400 focus:bg-white/10 focus:text-red-400"
            onClick={handleLogout}
            disabled={isLoading}
          >
            <LogOut className="mr-3 h-4 w-4" />
            <span>{isLoading ? '退出中...' : '退出登录'}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
