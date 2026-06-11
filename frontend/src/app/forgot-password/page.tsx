'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { forgotPassword } from '@/lib/api/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [resetToken, setResetToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) { setError('请输入邮箱地址'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('请输入有效的邮箱地址'); return; }

    setIsLoading(true);
    try {
      const response = await forgotPassword(email);
      setSuccess(true);
      if (response.resetToken) { setResetToken(response.resetToken); }
    } catch (err: any) {
      setError(err.response?.data?.detail || '发送重置邮件失败，请稍后重试');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <Card className="border-border/40 shadow-lg">
        <CardHeader className="space-y-1">
          <CardTitle className="text-2xl font-bold">忘记密码</CardTitle>
          <CardDescription>
            {success ? '重置邮件已发送，请检查您的邮箱' : '输入您的邮箱地址，我们将发送密码重置链接'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {success ? (
            <div className="space-y-4">
              <div className="flex items-center justify-center text-green-500">
                <CheckCircle className="h-16 w-16" />
              </div>
              <p className="text-center text-sm text-muted-foreground">
                我们已向 <strong className="text-foreground">{email}</strong> 发送了密码重置链接。请检查您的邮箱并按照说明重置密码。
              </p>
              {resetToken && (
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-xs text-muted-foreground mb-2">开发环境 - 重置令牌：</p>
                  <code className="text-xs break-all">{resetToken}</code>
                  <Button variant="link" className="p-0 h-auto text-xs" onClick={() => router.push(`/reset-password?token=${resetToken}`)}>
                    点击直接重置密码
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

              <div className="space-y-2">
                <Label htmlFor="email">邮箱地址</Label>
                <Input id="email" type="email" placeholder="请输入您的邮箱地址" value={email} onChange={(e) => setEmail(e.target.value)} disabled={isLoading} autoComplete="email" />
              </div>

              <Button type="submit" className="w-full" disabled={isLoading}>
                {isLoading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />发送中...</> : '发送重置链接'}
              </Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="flex flex-col space-y-4">
          <div className="text-sm text-center text-muted-foreground">
            想起密码了？{' '}
            <Link href="/login" className="text-primary hover:underline font-medium">返回登录</Link>
          </div>
          <Link href="/" className="text-sm text-center text-muted-foreground hover:text-foreground">
            返回首页
          </Link>
        </CardFooter>
      </Card>
    </AuthLayout>
  );
}
