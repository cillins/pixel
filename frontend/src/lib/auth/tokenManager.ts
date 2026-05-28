/**
 * Token 管理器
 *
 * access token 和 refresh token 现在存储在内存中（模块级变量），
 * 不再使用 localStorage，以防止 XSS 攻击窃取 token。
 * refresh token 由 HttpOnly cookie 管理（浏览器自动处理）。
 *
 * 保留原有函数签名以保持向后兼容。
 * 首次加载时会尝试迁移遗留的 localStorage 数据。
 */

const LEGACY_SESSION_KEY = 'auth-session';
const LEGACY_ACCESS_TOKEN_KEY = 'accessToken';
const LEGACY_AUTH_STORAGE_KEY = 'auth-storage';

export interface StoredSession {
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
}

// ============================================================
// 内存存储（替代 localStorage）
// ============================================================
let _accessToken: string | null = null;
let _refreshToken: string | null = null;
let _expiresAt: number | null = null;
let _migrated = false;

/**
 * 一次性迁移：从遗留的 localStorage 读取 token
 */
function migrateLegacyStorage(): void {
  if (_migrated || typeof window === 'undefined') return;
  _migrated = true;

  try {
    // 尝试从 auth-session 读取
    const raw = localStorage.getItem(LEGACY_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (parsed.accessToken) _accessToken = parsed.accessToken;
      if (parsed.refreshToken) _refreshToken = parsed.refreshToken;
      if (parsed.expiresAt) _expiresAt = parsed.expiresAt;
    }

    // 回退：从 standalone accessToken key 读取
    if (!_accessToken) {
      _accessToken = localStorage.getItem(LEGACY_ACCESS_TOKEN_KEY);
    }

    // 回退：从 legacy Zustand persist 读取
    if (!_accessToken) {
      const authStorage = localStorage.getItem(LEGACY_AUTH_STORAGE_KEY);
      if (authStorage) {
        const parsed = JSON.parse(authStorage);
        _accessToken = parsed?.state?.accessToken ?? null;
      }
    }

    // 迁移完成后清理遗留存储
    if (_accessToken) {
      localStorage.removeItem(LEGACY_SESSION_KEY);
      localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    }
  } catch {
    // 静默忽略 storage 错误
  }
}

export function getStoredSession(): StoredSession {
  migrateLegacyStorage();
  return {
    accessToken: _accessToken,
    refreshToken: _refreshToken,
    expiresAt: _expiresAt,
  };
}

export function setStoredSession(session: StoredSession): void {
  _accessToken = session.accessToken;
  _refreshToken = session.refreshToken;
  _expiresAt = session.expiresAt;
}

export function clearStoredSession(): void {
  _accessToken = null;
  _refreshToken = null;
  _expiresAt = null;

  // 同时清理可能残留的 localStorage 数据
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(LEGACY_SESSION_KEY);
      localStorage.removeItem(LEGACY_ACCESS_TOKEN_KEY);
      localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);
    } catch {
      // 静默忽略
    }
  }
}

export function getAccessToken(): string | null {
  migrateLegacyStorage();
  return _accessToken;
}

export function getRefreshToken(): string | null {
  migrateLegacyStorage();
  return _refreshToken;
}

export function getExpiresAt(): number | null {
  migrateLegacyStorage();
  return _expiresAt;
}

export function setAccessToken(token: string): void {
  _accessToken = token;
}

export function removeAccessToken(): void {
  _accessToken = null;
}

// ============================================================
// Cookie 辅助：从 __pixel_access cookie 读取 access token
// ============================================================
export function getAccessTokenFromCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)__pixel_access=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}
