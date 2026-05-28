import { OpenAPI } from './api';
import { getAccessToken } from './auth/tokenManager';
import { logger } from './utils/logger';

const clientLogger = logger.namespace('client');

/**
 * API 请求 Base URL（浏览器端）
 * - 不设或为空：请求走同源，由 Next rewrites 转发到 API_URL（同源、避免 CORS）
 * - 设为完整地址（如 http://localhost:8000）：直连后端
 * 服务端 rewrites 目标由 next.config 中的 API_URL 控制
 */
OpenAPI.BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

/**
 * 发送 cookie 以支持 HttpOnly refresh token
 */
OpenAPI.WITH_CREDENTIALS = true;

clientLogger.debug('OpenAPI.BASE configured');

/**
 * Set up JWT token resolver for authenticated requests
 * Reads the access token via tokenManager (handles all storage keys)
 */
OpenAPI.TOKEN = async () => {
  if (typeof window === 'undefined') {
    return '';
  }
  return getAccessToken() || '';
};

// Export all services and models from the generated client
export * from './api';
