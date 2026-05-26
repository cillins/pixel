/**
 * Logger utility with environment-aware log level filtering
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LOG_LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

interface Logger {
  debug(...args: any[]): void;
  info(...args: any[]): void;
  warn(...args: any[]): void;
  error(...args: any[]): void;
  log(...args: any[]): void;
  namespace(name: string): Logger;
}

const getMinLevel = (): LogLevel => {
  if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'production') {
    return 'warn';
  }
  return 'debug';
};

const createLogger = (prefix: string = '', minLevel: LogLevel = getMinLevel()): Logger => {
  const shouldLog = (level: LogLevel): boolean =>
    LOG_LEVEL_PRIORITY[level] >= LOG_LEVEL_PRIORITY[minLevel];

  const log = (level: LogLevel, ...args: any[]) => {
    if (!shouldLog(level)) return;
    const timestamp = new Date().toISOString();
    const prefixStr = prefix ? `[${prefix}]` : '';
    console[level](`[${timestamp}]${prefixStr}`, ...args);
  };

  return {
    debug: (...args: any[]) => log('debug', ...args),
    info: (...args: any[]) => log('info', ...args),
    warn: (...args: any[]) => log('warn', ...args),
    error: (...args: any[]) => log('error', ...args),
    log: (...args: any[]) => log('info', ...args),
    namespace: (name: string) => createLogger(prefix ? `${prefix}:${name}` : name, minLevel),
  };
};

export const logger = createLogger('pixel');
