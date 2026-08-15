'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { verifyResetToken, resetPassword } from '@/lib/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Eye, EyeOff, CheckCircle, Film } from 'lucide-react';

const SHOWCASE_IMAGES = [
  { src: '/images/auth/ai-neural-art.png', alt: '神经网络艺术' },
  { src: '/images/auth/robot-glass-emerald.png', alt: '翡翠玻璃机器人' },
];

function ImagePanel() {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Auto-rotate images every 8 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % SHOWCASE_IMAGES.length);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="hidden lg:flex lg:w-[60%] relative overflow-hidden bg-black">
      {SHOWCASE_IMAGES.map((image, index) => (
        <div
          key={image.src}
          style={{ transitionDuration: '2000ms' }}
          className={`absolute inset-0 transition-opacity ease-in-out ${
            index === currentImageIndex ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Image
            src={image.src}
            alt={image.alt}
            fill
            className="object-cover"
            priority={index === 0}
            sizes="60vw"
          />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/20" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/30" />
    </div>
  );
}

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isVerifying, setIsVerifying] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [tokenValid, setTokenValid] = useState(false);
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    if (!token) {
      setError('重置令牌无效或已过期');
      setIsVerifying(false);
      return;
    }

    const verifyToken = async () => {
      try {
        const response = await verifyResetToken(token);
        if (response.valid) {
          setTokenValid(true);
          setUserEmail(response.email || '');
        } else {
          setError('重置令牌无效或已过期');
        }
      } catch (err: any) {
        setError(err.response?.data?.detail || '重置令牌验证失败');
      } finally {
        setIsVerifying(false);
      }
    };

    verifyToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!newPassword) {
      setError('请输入新密码');
      return;
    }
    if (newPassword.length < 6) {
      setError('密码长度至少为6位');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setIsLoading(true);
    try {
      await resetPassword(token, newPassword);
      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 3000);
    } catch (err: any) {
      setError(err.response?.data?.detail || '密码重置失败，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen flex">
        <ImagePanel />
        <div className="flex-1 flex items-center justify-center bg-zinc-950">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
            <p className="text-zinc-500">正在验证重置令牌...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!tokenValid && error) {
    return (
      <div className="min-h-screen flex">
        <ImagePanel />
        <div className="flex-1 flex items-center justify-center p-8 bg-zinc-950">
          <div className="w-full max-w-sm text-center">
            <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
              <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center">
                <Film className="text-white w-5 h-5" strokeWidth={2.5} />
              </div>
              <span className="text-xl font-bold text-white">Pixel Studio</span>
            </div>
            <h2 className="text-2xl font-bold text-white mb-4">链接已失效</h2>
            <Alert variant="destructive" className="mb-4 bg-red-500/10 border-red-500/20 text-red-400">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <p className="text-sm text-zinc-400 mb-6">
              该密码重置链接已过期或无效。
            </p>
            <div className="space-y-3">
              <Link href="/forgot-password">
                <Button className="w-full h-11 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-medium">
                  重新申请重置
                </Button>
              </Link>
              <Link href="/login" className="block text-xs text-zinc-500 hover:text-zinc-400 transition-colors">
                返回登录
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      <ImagePanel />

      <div className="flex-1 flex items-center justify-center p-8 bg-zinc-950">
        <div className="w-full max-w-sm">
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center">
              <Film className="text-white w-5 h-5" strokeWidth={2.5} />
            </div>
            <span className="text-xl font-bold text-white">Pixel Studio</span>
          </div>

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">
              {success ? '密码重置成功' : '重置密码'}
            </h2>
            <p className="text-zinc-500 text-sm">
              {success
                ? '您的密码已成功重置'
                : userEmail
                ? `为 ${userEmail} 设置新密码`
                : '设置您的新密码'}
            </p>
          </div>

          {success ? (
            <div className="space-y-6">
              <div className="flex items-center justify-center text-cyan-500">
                <CheckCircle className="h-16 w-16" />
              </div>
              <p className="text-center text-sm text-zinc-400">
                您的密码已成功重置。
                <br />
                3秒后将自动跳转到登录页面。
              </p>
              <Link href="/login">
                <Button className="w-full h-11 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-medium">
                  立即登录
                </Button>
              </Link>
            </div>
          ) : (
            <>
              {error && (
                <Alert variant="destructive" className="mb-4 bg-red-500/10 border-red-500/20 text-red-400">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="newPassword" className="text-zinc-400 text-sm">
                    新密码
                  </Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="请输入新密码（至少6位）"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="new-password"
                      className="h-11 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 focus-visible:ring-cyan-500/50 focus-visible:border-cyan-500/50 pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-zinc-400 text-sm">
                    确认密码
                  </Label>
                  <Input
                    id="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="请再次输入新密码"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isLoading}
                    autoComplete="new-password"
                    className="h-11 bg-zinc-900 border-zinc-800 text-white placeholder:text-zinc-600 focus-visible:ring-cyan-500/50 focus-visible:border-cyan-500/50"
                  />
                </div>

                <Button
                  type="submit"
                  className="w-full h-11 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-medium shadow-lg shadow-cyan-500/20 transition-all duration-200"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      重置中...
                    </>
                  ) : (
                    '重置密码'
                  )}
                </Button>
              </form>

              <div className="mt-8 text-center">
                <p className="text-sm text-zinc-500">
                  想起密码了？{' '}
                  <Link href="/login" className="text-cyan-500 hover:text-cyan-400 font-medium transition-colors">
                    返回登录
                  </Link>
                </p>
              </div>

              <div className="mt-4 text-center">
                <Link href="/" className="text-xs text-zinc-600 hover:text-zinc-400 transition-colors">
                  返回首页
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ResetPasswordFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
        <p className="text-zinc-500">加载中...</p>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent />
    </Suspense>
  );
}
