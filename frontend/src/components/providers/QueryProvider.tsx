'use client';

import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query';
import { useState, useEffect, useRef } from 'react';
import { useAuthStore } from '@/lib/store/authStore';
import { setQueryClient } from '@/lib/queryClientAccessor';
import '@lib/client';

/**
 * 401 安全网处理器。
 *
 * 全局 axios 拦截器已经处理了 401 → 刷新 → 重定向的流程。
 * 这里只作为兜底：当 axios 拦截器未能处理时（例如 api 实例不继承全局拦截器），
 * 且 authStore 已确认认证状态后，才执行登出和重定向。
 */
function handleQuery401(error: unknown) {
  if (typeof window === 'undefined') return;
  if (window.location.pathname === '/login') return;

  // 支持两种错误格式：AxiosError (error.response.status) 和 ApiError (error.status)
  const httpStatus =
    (error as { response?: { status?: number } })?.response?.status ??
    (error as { status?: number })?.status;
  if (httpStatus !== 401) return;

  // 只有 hydrate 已确认用户为 authenticated 时才兜底处理 401。
  // status='idle' 表示 hydrate 正在刷新 token，不应触发登出。
  const { status: authStatus } = useAuthStore.getState();
  if (authStatus !== 'authenticated') return;

  useAuthStore.getState().logout().then(() => {
    window.location.href = '/login';
  });
}

export default function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    queryCache: new QueryCache({
      onError: handleQuery401,
    }),
    mutationCache: new MutationCache({
      onError: handleQuery401,
    }),
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        retry: 1,
      },
    },
  }));

  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const prevAuthRef = useRef<boolean | null>(null);

  useEffect(() => {
    setQueryClient(queryClient);
    return () => setQueryClient(null);
  }, [queryClient]);

  useEffect(() => {
    if (prevAuthRef.current !== null && prevAuthRef.current !== isAuthenticated) {
      // Only remove auth-dependent queries; preserve public queries (models, styles, etc.)
      // queryClient.clear() was too aggressive — it wiped model/style caches causing
      // unnecessary "loading" states for data that doesn't depend on authentication.
      queryClient.removeQueries({
        predicate: (query) => {
          const firstKey = query.queryKey[0];
          // Keep all config queries (models, styles, options, provider configs)
          if (firstKey === 'config') return false;
          return true;
        },
      });
    }
    prevAuthRef.current = isAuthenticated;
  }, [isAuthenticated, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  );
}
