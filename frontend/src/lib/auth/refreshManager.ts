/**
 * Token 刷新管理器
 *
 * 统一管理 access token 刷新逻辑，提供：
 * - Promise 去重（并发 401 只触发一次刷新）
 * - Cookie-based 刷新（refresh token 在 HttpOnly cookie 中）
 * - 向后兼容：同时发送 body 中的 refresh token（过渡期）
 * - 主动刷新：在 token 过期前 60s 自动刷新
 * - Visibility API：标签页重新可见时检查 token 状态
 */

import axios from 'axios';
import { getStoredSession, setStoredSession } from './tokenManager';
import { broadcastTokenRefresh } from './crossTabSync';

const baseURL = process.env.NEXT_PUBLIC_API_URL ?? '';
const REFRESH_ENDPOINT = '/api/v1/auth/refresh';

/** 主动刷新提前量：token 过期前 60 秒 */
const PROACTIVE_REFRESH_BUFFER_MS = 60_000;
/** 最小刷新间隔，防止过于频繁的刷新 */
const MIN_REFRESH_INTERVAL_MS = 10_000;

/** 模块级别的共享刷新 Promise，用于去重并发请求 */
let refreshPromise: Promise<string | null> | null = null;

/** 主动刷新定时器 */
let proactiveTimer: ReturnType<typeof setTimeout> | null = null;
/** Visibility API 监听器是否已注册 */
let visibilityListenerActive = false;
/** 标签页隐藏的时间戳 */
let hiddenAt: number | null = null;

/**
 * 转换 snake_case 到 camelCase（仅用于刷新响应解析）
 */
function toCamelCase(str: string): string {
  return str.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
}

function convertToCamelCase<T>(obj: unknown): T {
  if (obj === null || obj === undefined) return obj as T;
  if (Array.isArray(obj)) return obj.map((item) => convertToCamelCase(item)) as T;
  if (typeof obj === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
      result[toCamelCase(key)] = convertToCamelCase(value);
    }
    return result as T;
  }
  return obj as T;
}

/**
 * 执行一次 token 刷新。
 *
 * 使用 withCredentials: true 发送 HttpOnly cookie 中的 refresh token。
 * 同时在请求体中发送 refresh token 以兼容旧版后端。
 */
async function doRefreshAccessToken(): Promise<string | null> {
  const session = getStoredSession();

  // 构建请求体：包含 refreshToken 以兼容尚未部署 cookie 的后端
  const body: Record<string, string> = {};
  if (session.refreshToken) {
    body.refreshToken = session.refreshToken;
  }

  let response;
  try {
    response = await axios.post(
      `${baseURL}${REFRESH_ENDPOINT}`,
      body,
      {
        headers: { 'Content-Type': 'application/json' },
        // 发送 cookie（包含 HttpOnly refresh_token）
        withCredentials: true,
        // 防止全局 401 拦截器再次尝试刷新
        skipAuthRefresh: true,
      }
    );
  } catch {
    // 刷新失败（401 过期、网络错误等），静默返回 null
    return null;
  }

  const payload = convertToCamelCase<{
    data?: {
      accessToken?: string;
      refreshToken?: string;
      expiresIn?: number;
    };
    accessToken?: string;
    refreshToken?: string;
    expiresIn?: number;
  }>(response.data);

  const sessionData = payload.data ?? payload;
  const accessToken = sessionData.accessToken ?? null;

  if (!accessToken) {
    return null;
  }

  // 计算新的过期时间
  const newExpiresAt = sessionData.expiresIn
    ? Date.now() + sessionData.expiresIn * 1000
    : session.expiresAt;

  // 更新内存中的 session
  setStoredSession({
    accessToken,
    refreshToken: sessionData.refreshToken ?? session.refreshToken,
    expiresAt: newExpiresAt,
  });

  // 广播新 token 到其他标签
  if (newExpiresAt) {
    broadcastTokenRefresh(accessToken, newExpiresAt);
    // 调度下一次主动刷新
    scheduleProactiveRefresh(newExpiresAt);
  }

  return accessToken;
}

/**
 * 获取去重后的刷新 Promise。
 * 多个并发 401 调用此方法只会触发一次实际刷新。
 */
export function getRefreshPromise(): Promise<string | null> {
  refreshPromise ??= doRefreshAccessToken().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

/**
 * 检查 URL 是否应跳过自动刷新（认证端点本身不应触发刷新）
 */
export function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  const SKIP_PATHS = [
    REFRESH_ENDPOINT,
    '/api/v1/auth/login',
    '/api/v1/auth/register',
    '/api/v1/auth/logout',
  ];
  return SKIP_PATHS.some((path) => url.includes(path));
}

// ============================================================
// 主动刷新（Proactive Refresh）
// ============================================================

/**
 * 处理标签页可见性变化。
 * 当标签页从隐藏变为可见时，检查 token 是否需要刷新。
 */
function handleVisibilityChange(): void {
  if (typeof document === 'undefined') return;

  if (document.hidden) {
    hiddenAt = Date.now();
    return;
  }

  // 标签页变为可见
  const session = getStoredSession();
  if (!session.expiresAt) return;

  const now = Date.now();
  const timeUntilExpiry = session.expiresAt - now;

  if (timeUntilExpiry <= PROACTIVE_REFRESH_BUFFER_MS) {
    // Token 已过期或即将过期，立即刷新
    getRefreshPromise();
  } else {
    // 重新调度定时器
    scheduleProactiveRefresh(session.expiresAt);
  }
}

/**
 * 调度主动刷新定时器。
 * 在 token 过期前 PROACTIVE_REFRESH_BUFFER_MS 毫秒时自动触发刷新。
 */
export function scheduleProactiveRefresh(expiresAt: number): void {
  // 清除旧定时器
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }

  const now = Date.now();
  const delay = Math.max(expiresAt - PROACTIVE_REFRESH_BUFFER_MS - now, MIN_REFRESH_INTERVAL_MS);

  proactiveTimer = setTimeout(() => {
    proactiveTimer = null;
    // 仅在页面可见时执行刷新
    if (typeof document !== 'undefined' && !document.hidden) {
      getRefreshPromise();
    }
  }, delay);
}

/**
 * 初始化主动刷新系统。
 * 注册 Visibility API 监听器，在标签页重新可见时检查 token。
 * 返回清理函数。
 */
export function initProactiveRefresh(): () => void {
  if (typeof document === 'undefined') return () => {};

  if (!visibilityListenerActive) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
    visibilityListenerActive = true;
  }

  // 如果已有 expiresAt，立即调度
  const session = getStoredSession();
  if (session.expiresAt) {
    scheduleProactiveRefresh(session.expiresAt);
  }

  return () => {
    stopProactiveRefresh();
  };
}

/**
 * 停止主动刷新系统，清理定时器和监听器。
 */
export function stopProactiveRefresh(): void {
  if (proactiveTimer) {
    clearTimeout(proactiveTimer);
    proactiveTimer = null;
  }
  if (visibilityListenerActive && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    visibilityListenerActive = false;
  }
  hiddenAt = null;
}
