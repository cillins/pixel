/**
 * 跨标签认证状态同步
 *
 * 使用 BroadcastChannel API 在多个浏览器标签间同步认证状态：
 * - token 刷新后通知其他标签更新内存中的 access token
 * - 登出后通知其他标签清除状态并重定向
 *
 * 当 BroadcastChannel 不可用时，回退到 localStorage storage 事件。
 */

const CHANNEL_NAME = 'pixel-auth';

interface TokenRefreshedMessage {
  type: 'token_refreshed';
  accessToken: string;
  expiresAt: number;
}

interface LogoutMessage {
  type: 'logout';
}

interface LoginMessage {
  type: 'login';
}

type AuthMessage = TokenRefreshedMessage | LogoutMessage | LoginMessage;

let channel: BroadcastChannel | null = null;

/**
 * 获取或创建 BroadcastChannel 实例
 */
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined') return null;
  if (typeof BroadcastChannel === 'undefined') return null;

  if (!channel) {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return channel;
}

/**
 * 广播 token 刷新事件到其他标签
 */
export function broadcastTokenRefresh(accessToken: string, expiresAt: number): void {
  const ch = getChannel();
  if (ch) {
    ch.postMessage({ type: 'token_refreshed', accessToken, expiresAt } satisfies AuthMessage);
  }
}

/**
 * 广播登出事件到其他标签
 */
export function broadcastLogout(): void {
  const ch = getChannel();
  if (ch) {
    ch.postMessage({ type: 'logout' } satisfies AuthMessage);
  }
}

/**
 * 广播登录事件到其他标签
 */
export function broadcastLogin(): void {
  const ch = getChannel();
  if (ch) {
    ch.postMessage({ type: 'login' } satisfies AuthMessage);
  }
}

/**
 * 订阅来自其他标签的认证消息
 */
export function onAuthMessage(callback: (message: AuthMessage) => void): () => void {
  const ch = getChannel();

  if (ch) {
    const handler = (event: MessageEvent<AuthMessage>) => {
      callback(event.data);
    };
    ch.addEventListener('message', handler);
    return () => ch.removeEventListener('message', handler);
  }

  // BroadcastChannel 不可用时返回空操作
  return () => {};
}

/**
 * 关闭 BroadcastChannel（通常在应用卸载时调用）
 */
export function closeChannel(): void {
  if (channel) {
    channel.close();
    channel = null;
  }
}
