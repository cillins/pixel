import { create } from 'zustand';
import {
  clearStoredSession,
  getAccessTokenFromCookie,
  getStoredSession,
  setStoredSession,
} from '@/lib/auth/tokenManager';
import {
  getCurrentSession,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type SessionInfo,
  type User,
} from '@/lib/api/auth';
import { broadcastLogout, onAuthMessage } from '@/lib/auth/crossTabSync';
import {
  getRefreshPromise,
  initProactiveRefresh,
  scheduleProactiveRefresh,
  stopProactiveRefresh,
} from '@/lib/auth/refreshManager';

/**
 * 同步恢复 token 到内存（模块顶层，import 时立即执行）。
 *
 * 页面刷新后内存被清空，但 cookie 仍在。必须在任何 API 请求发出前
 * 将 cookie 中的 access token 恢复到 tokenManager 内存中，
 * 否则并发请求（如 useModels）会因无 Authorization header 而触发 401。
 */
(() => {
  try {
    const stored = getStoredSession(); // 触发 legacy localStorage 迁移
    if (!stored.accessToken) {
      const cookieToken = getAccessTokenFromCookie();
      if (cookieToken) {
        const expiry = (() => {
          try {
            const parts = cookieToken.split('.');
            if (parts.length !== 3) return null;
            const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
            return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
          } catch {
            return null;
          }
        })();
        setStoredSession({ accessToken: cookieToken, refreshToken: null, expiresAt: expiry });
      }
    }
  } catch {
    // 静默忽略：SSR 或其他环境限制
  }
})();

/** Hydration promise deduplication — prevents concurrent hydrate() calls */
let _hydrationPromise: Promise<void> | null = null;

/**
 * 本地解码 JWT payload 获取过期时间（不验证签名，仅用于客户端检查）
 */
function decodeJwtExpiry(token: string): number | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

interface AuthState {
  user: User | null;
  session: SessionInfo | null;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  hasHydrated: boolean;
  status: 'idle' | 'authenticated' | 'anonymous';
  setAuth: (user: User, session: { accessToken: string; refreshToken?: string | null; expiresAt?: number | null }) => void;
  logout: () => Promise<void>;
  login: (credentials: { username: string; password: string }) => Promise<void>;
  register: (data: { username: string; email: string; password: string }) => Promise<void>;
  clearError: () => void;
  fetchSession: () => Promise<void>;
  updateAvatar: (avatarUrl: string) => void;
  hydrate: () => Promise<void>;
  initCrossTabSync: () => () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  session: null,
  accessToken: null,
  refreshToken: null,
  expiresAt: null,
  isAuthenticated: false,
  isLoading: false,
  error: null,
  hasHydrated: false, // 初始为 false，等待 hydration 完成
  status: 'idle',

  setAuth: (user, session) => {
    const storedSession = {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken ?? null,
      expiresAt: session.expiresAt ?? null,
    };
    setStoredSession(storedSession);
    set({
      user,
      session: null,
      accessToken: storedSession.accessToken,
      refreshToken: storedSession.refreshToken,
      expiresAt: storedSession.expiresAt,
      isAuthenticated: true,
      status: 'authenticated',
    });
    // 调度主动刷新
    if (storedSession.expiresAt) {
      scheduleProactiveRefresh(storedSession.expiresAt);
    }
  },

  logout: async () => {
    const session = getStoredSession();
    const refreshToken = session.refreshToken;
    const accessToken = session.accessToken;

    try {
      if (accessToken) {
        await logoutRequest(refreshToken ?? undefined);
      }
    } catch {
      // Clear local auth state even if server-side revocation fails.
    } finally {
      clearStoredSession();
      stopProactiveRefresh();
      // 通知其他标签登出
      broadcastLogout();
      set({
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
    }
  },

  login: async (credentials: { username: string; password: string }) => {
    set({ isLoading: true, error: null });
    try {
      const { accessToken, refreshToken, expiresIn, user } = await loginRequest(credentials);
      if (!accessToken) {
        throw new Error('No access token received');
      }
      const expiresAt = Date.now() + expiresIn * 1000;
      setStoredSession({ accessToken, refreshToken, expiresAt });
      set({
        user,
        session: null,
        accessToken,
        refreshToken,
        expiresAt,
        isAuthenticated: true,
        isLoading: false,
        status: 'authenticated',
      });
      // 调度主动刷新
      scheduleProactiveRefresh(expiresAt);
    } catch (err: any) {
      set({ error: err.response?.data?.message || err.message || 'Login failed', isLoading: false });
      throw err;
    }
  },

  register: async (data: { username: string; email: string; password: string }) => {
    set({ isLoading: true, error: null });
    try {
      const { accessToken, refreshToken, expiresIn, user } = await registerRequest(data);
      if (!accessToken) {
        throw new Error('No access token received');
      }
      const expiresAt = Date.now() + expiresIn * 1000;
      setStoredSession({ accessToken, refreshToken, expiresAt });
      set({
        user,
        session: null,
        accessToken,
        refreshToken,
        expiresAt,
        isAuthenticated: true,
        isLoading: false,
        status: 'authenticated',
      });
      // 调度主动刷新
      scheduleProactiveRefresh(expiresAt);
    } catch (err: any) {
      set({ error: err.response?.data?.message || 'Registration failed', isLoading: false });
      throw err;
    }
  },

  clearError: () => set({ error: null }),

  fetchSession: async () => {
    try {
      const response = await getCurrentSession();
      set((state) => ({
        user: response.user,
        session: response.session ?? null,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        expiresAt: response.session?.expiresAt ?? state.expiresAt,
        isAuthenticated: response.authenticated,
        status: response.authenticated ? 'authenticated' : 'anonymous',
      }));
    } catch (error: unknown) {
      // 仅在明确的 401 时重置为 anonymous（此时 api 拦截器已尝试刷新且失败）。
      // 对于网络错误、500 等临时故障，保持当前乐观状态不变。
      const httpStatus = (error as { response?: { status?: number } })?.response?.status;
      if (httpStatus === 401) {
        // Session 确实无效（access token 失效 + refresh 也失败）。
        // 直接清除本地状态，不发送 logout 请求（token 已无效，发 logout 会失败或不必要地清除 cookie）。
        clearStoredSession();
        stopProactiveRefresh();
        set({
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
      }
      // 非 401 错误：静默保持当前状态
    }
  },

  updateAvatar: (avatarUrl: string) => {
    set((state) => ({
      user: state.user ? { ...state.user, avatarUrl } : null,
    }));
  },

  hydrate: async () => {
    // Deduplicate concurrent hydrate calls (e.g. React Strict Mode double-invoke)
    if (_hydrationPromise) return _hydrationPromise;

    _hydrationPromise = (async () => {
      try {
        // 优先从内存获取，其次从 cookie（__pixel_access）
        const session = getStoredSession();
        const accessToken = session.accessToken ?? getAccessTokenFromCookie();

        if (accessToken) {
          const expiry = decodeJwtExpiry(accessToken);
          const now = Date.now();
          const isExpiringSoon = expiry !== null && expiry - now < 60_000;

          if (isExpiringSoon) {
            // Token 已过期或即将过期，尝试静默刷新
            set({
              accessToken,
              refreshToken: session.refreshToken,
              expiresAt: session.expiresAt,
              isAuthenticated: false,
              isLoading: true,
              status: 'idle',
              hasHydrated: true,
            });
            const newToken = await getRefreshPromise();
            if (newToken) {
              await get().fetchSession();
            } else {
              set({
                status: 'anonymous',
                isAuthenticated: false,
                isLoading: false,
                hasHydrated: true,
              });
            }
          } else {
            // Token 仍然有效，设为已认证，同步获取用户信息
            const effectiveExpiry = expiry ?? session.expiresAt;
            // 同步写入内存 tokenManager，确保后续 API 请求携带 token
            setStoredSession({
              accessToken,
              refreshToken: session.refreshToken,
              expiresAt: effectiveExpiry,
            });
            set({
              accessToken,
              refreshToken: session.refreshToken,
              expiresAt: effectiveExpiry,
              isAuthenticated: true,
              isLoading: true,
              status: 'authenticated',
              hasHydrated: true,
            });
            // 调度主动刷新
            if (effectiveExpiry) {
              scheduleProactiveRefresh(effectiveExpiry);
            }
            // 等待获取用户信息（确保 user 在渲染前就绪）
            await get().fetchSession();
            set({ isLoading: false });
          }
        } else {
          // 没有 access token，但 cookie 中可能有 refresh token
          set({ hasHydrated: true, isLoading: true, status: 'idle' });
          const newToken = await getRefreshPromise();
          if (newToken) {
            await get().fetchSession();
          } else {
            set({
              status: 'anonymous',
              isAuthenticated: false,
              isLoading: false,
              hasHydrated: true,
            });
          }
        }
      } catch {
        // 任何未预期的错误都回退到 anonymous
        set({
          status: 'anonymous',
          isAuthenticated: false,
          isLoading: false,
          hasHydrated: true,
        });
      }
    })().finally(() => {
      _hydrationPromise = null;
    });

    return _hydrationPromise;
  },

  initCrossTabSync: () => {
    return onAuthMessage((message) => {
      if (message.type === 'logout') {
        // 其他标签登出，本标签也清除状态
        clearStoredSession();
        set({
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
        // 重定向到登录页
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      } else if (message.type === 'token_refreshed') {
        // 其他标签刷新了 token，更新本标签的内存状态
        setStoredSession({
          accessToken: message.accessToken,
          refreshToken: null, // refresh token 在 cookie 中，不在内存
          expiresAt: message.expiresAt,
        });
        set({
          accessToken: message.accessToken,
          expiresAt: message.expiresAt,
        });
        // 调度本标签的主动刷新
        scheduleProactiveRefresh(message.expiresAt);
      }
    });
  },
}));
