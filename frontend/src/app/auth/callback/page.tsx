'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const accessToken = searchParams.get('access_token');
    const refreshToken = searchParams.get('refresh_token');

    if (accessToken && refreshToken) {
      // Store tokens in cookies (matching existing auth flow)
      document.cookie = `__pixel_access=${accessToken}; path=/; max-age=${30 * 60}; samesite=lax`;
      document.cookie = `refresh_token=${refreshToken}; path=/api/v1/auth; max-age=${14 * 86400}; samesite=lax; httponly`;
      document.cookie = `__pixel_session=active; path=/; max-age=${14 * 86400}; samesite=lax`;

      // Redirect to home
      router.push('/');
    } else {
      setError('登录失败：未收到有效的令牌');
      // Redirect to login after 3 seconds
      setTimeout(() => router.push('/login'), 3000);
    }
  }, [searchParams, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="text-center">
        {error ? (
          <>
            <div className="text-red-400 mb-4">{error}</div>
            <p className="text-zinc-500 text-sm">正在返回登录页面...</p>
          </>
        ) : (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-cyan-500 mx-auto mb-4" />
            <p className="text-zinc-400">正在完成登录...</p>
          </>
        )}
      </div>
    </div>
  );
}

function AuthCallbackFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin text-cyan-500 mx-auto mb-4" />
        <p className="text-zinc-400">正在完成登录...</p>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<AuthCallbackFallback />}>
      <AuthCallbackContent />
    </Suspense>
  );
}
