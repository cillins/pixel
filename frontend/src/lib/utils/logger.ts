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
  debug(...args: unknown[]): void;
  info(...args: unknown[]): void;
  warn(...args: unknown[]): void;
  error(...args: unknown[]): void;
  log(...args: unknown[]): void;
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

  const log = (level: LogLevel, ...args: unknown[]) => {
    if (!shouldLog(level)) return;
    const timestamp = new Date().toISOString();
    const prefixStr = prefix ? `[${prefix}]` : '';
    const fn = console[level];
    if (typeof fn === 'function') fn(`[${timestamp}]${prefixStr}`, ...args);
  };

  return {
    debug: (...args: unknown[]) => log('debug', ...args),
    info: (...args: unknown[]) => log('info', ...args),
    warn: (...args: unknown[]) => log('warn', ...args),
    error: (...args: unknown[]) => log('error', ...args),
    log: (...args: unknown[]) => log('info', ...args),
    namespace: (name: string) => createLogger(prefix ? `${prefix}:${name}` : name, minLevel),
  };
};

export const logger = createLogger('pixel');
