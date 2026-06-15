'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuthStore } from '@/lib/store/authStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ChevronDown, Github, Loader2, Lock, Mail } from 'lucide-react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';
  const { login, isLoading, error, clearError, isAuthenticated } = useAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [validationError, setValidationError] = useState('');

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push(redirect);
    }
  }, [isAuthenticated, router, redirect]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setValidationError('');

    if (!agreed) {
      setValidationError('请先同意服务条款和隐私政策');
      return;
    }
    if (!username.trim()) {
      setValidationError('请输入电子邮件地址');
      return;
    }
    if (!password) {
      setValidationError('请输入密码');
      return;
    }

    try {
      await login({ username, password });
      router.push(redirect);
    } catch (error) {
      // Error is handled by the store
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#0a0a0a] text-white">
      <header className="flex h-20 items-center justify-between px-7">
        <Link href="/" className="flex items-center gap-3">
          <div className="relative h-8 w-8">
            <span className="absolute left-1 top-2 h-7 w-4 rounded-full bg-cyan-300/90" />
            <span className="absolute left-3 top-1 h-8 w-4 rotate-45 rounded-full bg-lime-300/90" />
            <span className="absolute left-5 top-2 h-7 w-4 rotate-[105deg] rounded-full bg-violet-400/90" />
            <span className="absolute left-2 top-5 h-6 w-4 rotate-[150deg] rounded-full bg-fuchsia-400/90" />
          </div>
          <span className="text-2xl font-semibold tracking-[-0.04em]">Pixel</span>
        </Link>
        <button className="flex h-11 items-center gap-2 rounded-xl bg-white/[0.08] px-4 text-sm font-semibold text-zinc-200">
          简体中文
          <ChevronDown className="h-4 w-4" />
        </button>
      </header>

      <main className="flex flex-1 items-start justify-center px-6 pt-[4vh]">
        <div className="w-full max-w-[460px]">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex items-center gap-3">
              <div className="relative h-9 w-9">
                <span className="absolute left-1 top-2 h-8 w-5 rounded-full bg-cyan-300/90" />
                <span className="absolute left-3 top-1 h-9 w-5 rotate-45 rounded-full bg-lime-300/90" />
                <span className="absolute left-5 top-2 h-8 w-5 rotate-[105deg] rounded-full bg-violet-400/90" />
                <span className="absolute left-2 top-5 h-7 w-5 rotate-[150deg] rounded-full bg-fuchsia-400/90" />
              </div>
              <span className="text-3xl font-semibold tracking-[-0.05em]">Pixel</span>
            </div>
            <h1 className="text-4xl font-semibold tracking-[-0.05em]">登录或注册</h1>
            <p className="mt-3 text-base font-medium text-zinc-500">让创意成真</p>
          </div>

          <div className="mb-5 space-y-3.5">
            <Button
              variant="outline"
              className="h-[52px] w-full rounded-full border border-white/20 bg-transparent text-base font-semibold text-zinc-100 hover:bg-white/[0.055] hover:text-white"
              onClick={() => window.location.href = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001'}/api/v1/auth/google`}
            >
              <svg className="mr-3 h-6 w-6" viewBox="0 0 24 24">
                <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
              </svg>
              使用 Google 继续
            </Button>
            <Button
              variant="outline"
              className="h-[52px] w-full rounded-full border border-white/20 bg-transparent text-base font-semibold text-zinc-100 hover:bg-white/[0.055] hover:text-white"
              onClick={() => window.location.href = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8001'}/api/v1/auth/github`}
            >
              <Github className="mr-3 h-5 w-5" />
              使用 GitHub 继续
            </Button>
          </div>

          <div className="relative mb-5">
            <div className="absolute inset-0 flex items-center">
              <div className="h-px w-full bg-white/10" />
            </div>
            <div className="relative flex justify-center text-sm">
              <span className="bg-[#0a0a0a] px-5 text-zinc-500">或</span>
            </div>
          </div>

          {/* Error Alert */}
          {(error || validationError) && (
            <Alert variant="destructive" className="mb-4 bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>
                {validationError || error}
              </AlertDescription>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
              <Input
                id="username"
                type="text"
                placeholder="电子邮件地址"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={isLoading}
                autoComplete="username"
                className="h-[52px] rounded-full border-white/20 bg-transparent pl-12 text-sm font-semibold text-white placeholder:text-zinc-600 focus-visible:border-white/25 focus-visible:ring-0"
              />
            </div>

            <div className="relative">
              <Lock className="pointer-events-none absolute left-6 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
              <Input
                id="password"
                type="password"
                placeholder="密码"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                autoComplete="current-password"
                className="h-[52px] rounded-full border-white/20 bg-transparent pl-12 text-sm font-semibold text-white placeholder:text-zinc-600 focus-visible:border-white/25 focus-visible:ring-0"
              />
            </div>

            <Button
              type="submit"
              className="h-[52px] w-full rounded-full bg-[#246f8d] text-base font-semibold text-white shadow-none transition-colors hover:bg-[#2a7f9f] disabled:bg-[#246f8d]/75 disabled:text-white/45"
              disabled={isLoading || !agreed}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  登录中...
                </>
              ) : (
                '继续'
              )}
            </Button>
          </form>

          <label className="mt-7 flex items-center justify-center gap-3 text-xs font-semibold text-zinc-500">
            <input
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="h-5 w-5 rounded border border-white/20 bg-transparent accent-[#2a7f9f]"
            />
            <span>
              注册即表示您同意我们的{' '}
              <Link href="/terms" className="text-zinc-300 underline underline-offset-4">
              服务条款
            </Link>
              {' '}|{' '}
              <Link href="/community" className="text-zinc-300 underline underline-offset-4">
                社区准则
              </Link>
              {' '}|{' '}
              <Link href="/privacy" className="text-zinc-300 underline underline-offset-4">
              隐私政策
            </Link>
            </span>
          </label>
        </div>
      </main>
    </div>
  );
}

function LoginFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
        <p className="text-zinc-500">加载中...</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent />
    </Suspense>
  );
}
