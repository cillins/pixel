/**
 * API Client wrapper
 *
 * Features:
 * - Automatic snake_case to camelCase conversion for responses
 * - JWT token injection from memory
 * - 401 auto-refresh with promise deduplication (on global axios)
 * - credentials: include for cookie-based refresh token
 */

import axios from 'axios';
import {
  clearStoredSession,
  getAccessToken,
} from '@/lib/auth/tokenManager';
import { getRefreshPromise, shouldSkipRefresh } from '@/lib/auth/refreshManager';
import { useAuthStore } from '@/lib/store/authStore';

const baseURL = process.env.NEXT_PUBLIC_API_URL ?? '';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
    skipAuthRefresh?: boolean;
  }
  interface AxiosRequestConfig {
    skipAuthRefresh?: boolean;
  }
}

/**
 * Convert snake_case to camelCase
 */
function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

/**
 * Recursively convert object keys from snake_case to camelCase
 */
export function convertToCamelCase<T>(obj: unknown): T {
  if (obj === null || obj === undefined) {
    return obj as T;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => convertToCamelCase(item)) as T;
  }

  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const camelKey = toCamelCase(key);
      result[camelKey] = convertToCamelCase(value);
    }
    return result as T;
  }

  return obj as T;
}

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  // 发送 cookie 以支持 HttpOnly refresh token
  withCredentials: true,
});

// ============================================================
// Request interceptor: inject JWT token from memory
// ============================================================
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ============================================================
// 401 处理：在 global axios 上注册拦截器
// 这样手写的 api 实例和生成的 OpenAPI 服务都能受益
// ============================================================

async function handleUnauthorizedRedirect(): Promise<void> {
  // 直接清除本地状态，不调用 store.logout()（避免用失效 token 请求服务端）
  clearStoredSession();

  // 重置 Zustand 状态为 anonymous（不调用 logout action）
  useAuthStore.setState({
    user: null,
    session: null,
    accessToken: null,
    refreshToken: null,
    expiresAt: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    status: 'anonymous',
  });

  if (typeof window === 'undefined') {
    return;
  }

  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

/**
 * 全局 axios 响应拦截器：处理 401 自动刷新。
 * 注册在 axios.defaults 上，所有 axios 实例（包括生成的 OpenAPI 客户端）都会生效。
 */
axios.interceptors.response.use(
  undefined, // 成功不处理
  async (error) => {
    const originalRequest = error.config;
    const isUnauthorized = error.response?.status === 401;

    if (
      !isUnauthorized ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.skipAuthRefresh ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    // hydrate 尚未完成认证判定时，不处理 401 —— 让 hydrate() 来决定认证状态。
    // status 为 'idle' 表示 hydrate 正在工作中（已设 hasHydrated=true 但还没完成刷新）。
    // 只有 status 为 'authenticated' 时才处理 401（说明之前已确认过认证，token 刚刚失效）。
    const { status: authStatus } = useAuthStore.getState();
    if (authStatus !== 'authenticated') {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const refreshedAccessToken = await getRefreshPromise();
      if (!refreshedAccessToken) {
        await handleUnauthorizedRedirect();
        return Promise.reject(error);
      }

      originalRequest.headers.Authorization = `Bearer ${refreshedAccessToken}`;
      return axios(originalRequest);
    } catch (refreshError) {
      await handleUnauthorizedRedirect();
      return Promise.reject(refreshError);
    }
  }
);

// ============================================================
// api 实例 401 自动刷新拦截器
// 注意：axios.create() 实例不继承 axios.interceptors，必须单独注册。
// 此拦截器必须在 camelCase 拦截器之前注册（FIFO 顺序）。
// ============================================================
api.interceptors.response.use(
  undefined,
  async (error) => {
    const originalRequest = error.config;
    const isUnauthorized = error.response?.status === 401;

    if (
      !isUnauthorized ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest.skipAuthRefresh ||
      shouldSkipRefresh(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    const { status: authStatus } = useAuthStore.getState();
    if (authStatus !== 'authenticated') {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const refreshedAccessToken = await getRefreshPromise();
      if (!refreshedAccessToken) {
        return Promise.reject(error);
      }
      originalRequest.headers.Authorization = `Bearer ${refreshedAccessToken}`;
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

// ============================================================
// api 实例专属拦截器：camelCase 转换
// ============================================================
api.interceptors.response.use(
  (response) => {
    if (response.data) {
      response.data = convertToCamelCase(response.data);
    }
    return response;
  },
  (error) => {
    if (error.response?.data) {
      error.response.data = convertToCamelCase(error.response.data);
    }
    return Promise.reject(error);
  }
);
