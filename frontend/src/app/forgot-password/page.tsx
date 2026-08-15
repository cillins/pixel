'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { forgotPassword } from '@/lib/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle, Film } from 'lucide-react';

const SHOWCASE_IMAGES = [
  { src: '/images/auth/ai-neural-art.png', alt: '神经网络艺术' },
  { src: '/images/auth/robot-glass-emerald.png', alt: '翡翠玻璃机器人' },
];

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  // Auto-rotate images every 8 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % SHOWCASE_IMAGES.length);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('请输入邮箱地址');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('请输入有效的邮箱地址');
      return;
    }

    setIsLoading(true);
    try {
      const response = await forgotPassword(email);
      setSuccess(true);
      if (response.resetToken) {
        setResetToken(response.resetToken);
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || '发送重置邮件失败，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left Panel - Image */}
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

      {/* Right Panel - Form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-zinc-950">
        <div className="w-full max-w-sm">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center justify-center gap-2 mb-8">
            <div className="w-10 h-10 bg-gradient-to-br from-cyan-500 to-blue-600 rounded-xl flex items-center justify-center">
              <Film className="text-white w-5 h-5" strokeWidth={2.5} />
            </div>
            <span className="text-xl font-bold text-white">Pixel Studio</span>
          </div>

          {/* Heading */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white mb-2">
              {success ? '邮件已发送' : '忘记密码'}
            </h2>
            <p className="text-zinc-500 text-sm">
              {success
                ? '重置邮件已发送，请检查您的邮箱'
                : '输入您的邮箱地址，我们将发送密码重置链接'}
            </p>
          </div>

          {success ? (
            <div className="space-y-6">
              <div className="flex items-center justify-center text-cyan-500">
                <CheckCircle className="h-16 w-16" />
              </div>
              <p className="text-center text-sm text-zinc-400">
                我们已向 <strong className="text-white">{email}</strong> 发送了密码重置链接。
                <br />
                请检查您的邮箱并按照说明重置密码。
              </p>
              {resetToken && (
                <div className="p-4 bg-zinc-900 rounded-xl border border-zinc-800">
                  <p className="text-xs text-zinc-500 mb-2">开发环境 - 重置令牌：</p>
                  <code className="text-xs break-all text-cyan-400">{resetToken}</code>
                  <Button
                    variant="link"
                    className="p-0 h-auto text-xs text-cyan-500 hover:text-cyan-400 mt-2"
                    onClick={() => router.push(`/reset-password?token=${resetToken}`)}
                  >
                    点击直接重置密码
                  </Button>
                </div>
              )}
              <Button
                className="w-full h-11 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-medium"
                onClick={() => router.push('/login')}
              >
                返回登录
              </Button>
            </div>
          ) : (
            <>
              {/* Error Alert */}
              {error && (
                <Alert variant="destructive" className="mb-4 bg-red-500/10 border-red-500/20 text-red-400">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-zinc-400 text-sm">
                    邮箱地址
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="请输入您的邮箱地址"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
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
                      发送中...
                    </>
                  ) : (
                    '发送重置链接'
                  )}
                </Button>
              </form>

              {/* Footer Links */}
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
