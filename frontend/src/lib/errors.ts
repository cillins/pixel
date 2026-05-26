/**
 * Errors Module
 */

export enum ErrorCode {
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  NOT_FOUND = 'NOT_FOUND',
  INVALID_PARAMETER = 'INVALID_PARAMETER',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  PROVIDER_ERROR = 'PROVIDER_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ErrorCode.NETWORK_ERROR]: '网络连接失败，请检查您的网络',
  [ErrorCode.TIMEOUT_ERROR]: '请求超时，请稍后重试',
  [ErrorCode.UNAUTHORIZED]: '未授权，请重新登录',
  [ErrorCode.FORBIDDEN]: '没有权限执行此操作',
  [ErrorCode.NOT_FOUND]: '请求的资源不存在',
  [ErrorCode.INVALID_PARAMETER]: '参数错误，请检查输入',
  [ErrorCode.RATE_LIMIT_EXCEEDED]: '请求过于频繁，请稍后重试',
  [ErrorCode.SERVICE_UNAVAILABLE]: '服务暂不可用，请稍后重试',
  [ErrorCode.PROVIDER_ERROR]: 'AI 服务提供商错误，请稍后重试',
  [ErrorCode.UNKNOWN_ERROR]: '发生未知错误，请重试',
};

export class AppError extends Error {
  code: string;
  details?: any;
  requestId?: string;
  timestamp: string;

  constructor(
    code: string,
    message?: string,
    details?: any,
    requestId?: string
  ) {
    const resolvedMessage =
      message ??
      (code in ERROR_MESSAGES
        ? ERROR_MESSAGES[code as ErrorCode]
        : '发生未知错误，请重试');
    super(resolvedMessage);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.timestamp = new Date().toISOString();
  }

  isRetryable(): boolean {
    return [
      ErrorCode.NETWORK_ERROR,
      ErrorCode.TIMEOUT_ERROR,
      ErrorCode.SERVICE_UNAVAILABLE,
      ErrorCode.RATE_LIMIT_EXCEEDED,
    ].includes(this.code as ErrorCode);
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
      requestId: this.requestId,
      timestamp: this.timestamp,
    };
  }

  static fromApiError(error: any): AppError {
    const data = error?.response?.data;
    return new AppError(
      data?.code ?? ErrorCode.UNKNOWN_ERROR,
      data?.message,
      data?.details,
      data?.request_id
    );
  }
}

export const ApiError = AppError;

export const parseApiError = (error: any): { message: string; code: string; details?: any; requestId?: string } => {
  // Backend error format
  if (error?.response?.data?.code) {
    const data = error.response.data;
    return {
      message: getUserFriendlyMessage(data.code as ErrorCode),
      code: data.code,
      details: data.details,
      requestId: data.request_id,
    };
  }

  // HTTP status codes
  const status = error?.response?.status;
  if (status) {
    const statusMap: Record<number, ErrorCode> = {
      400: ErrorCode.INVALID_PARAMETER,
      401: ErrorCode.UNAUTHORIZED,
      403: ErrorCode.FORBIDDEN,
      404: ErrorCode.NOT_FOUND,
      429: ErrorCode.RATE_LIMIT_EXCEEDED,
      500: ErrorCode.UNKNOWN_ERROR,
      503: ErrorCode.SERVICE_UNAVAILABLE,
    };
    const code = statusMap[status] ?? ErrorCode.UNKNOWN_ERROR;
    return { message: getUserFriendlyMessage(code), code };
  }

  // Network error (request sent but no response)
  if (error?.request && !error?.response) {
    return { message: getUserFriendlyMessage(ErrorCode.NETWORK_ERROR), code: ErrorCode.NETWORK_ERROR };
  }

  // Timeout
  if (error?.code === 'ECONNABORTED') {
    return { message: getUserFriendlyMessage(ErrorCode.TIMEOUT_ERROR), code: ErrorCode.TIMEOUT_ERROR };
  }

  // Fallback
  return { message: error?.message || 'Unknown error', code: ErrorCode.UNKNOWN_ERROR };
};

export const getUserFriendlyMessage = (code: ErrorCode, fallback?: string): string => {
  if (fallback) return fallback;
  return ERROR_MESSAGES[code] ?? ERROR_MESSAGES[ErrorCode.UNKNOWN_ERROR];
};

export const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  options?: {
    maxRetries?: number;
    initialDelay?: number;
    retryableErrors?: ErrorCode[];
  }
): Promise<T> => {
  const maxRetries = options?.maxRetries ?? 3;
  const initialDelay = options?.initialDelay ?? 1000;
  const retryableErrors = options?.retryableErrors ?? [];

  let lastError: any;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const parsed = parseApiError(error);
      const isRetryable = retryableErrors.length === 0 || retryableErrors.includes(parsed.code as ErrorCode);
      if (i < maxRetries - 1 && isRetryable) {
        await new Promise(resolve => setTimeout(resolve, initialDelay * Math.pow(2, i)));
      }
    }
  }
  throw lastError;
};
