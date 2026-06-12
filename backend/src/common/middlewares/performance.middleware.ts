import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response, NextFunction } from 'express';

/**
 * PerformanceMiddleware — logs slow requests and adds X-Response-Time header.
 *
 * Mirrors the Python `performance.py` middleware. Requests exceeding the
 * `SLOW_REQUEST_THRESHOLD_MS` (default 3000ms) are logged at WARN level.
 * Every response gets an `X-Response-Time` header with the elapsed ms.
 */
@Injectable()
export class PerformanceMiddleware implements NestMiddleware {
  private readonly logger = new Logger('Performance');
  private readonly thresholdMs: number;

  constructor(config: ConfigService) {
    this.thresholdMs = config.get<number>('SLOW_REQUEST_THRESHOLD_MS', 3000);
  }

  use(req: Request, res: Response, next: NextFunction): void {
    const start = Date.now();

    // Hook into the moment headers are about to be written.
    // `res.writeHead` is called by Express just before the response is
    // flushed, so this is the last safe point to append a header.
    const origWriteHead = res.writeHead.bind(res);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    res.writeHead = ((...args: any[]) => {
      const elapsed = Date.now() - start;
      res.setHeader('X-Response-Time', `${elapsed}ms`);
      return (origWriteHead as Function)(...args);
    }) as any;

    res.on('finish', () => {
      const elapsed = Date.now() - start;
      if (elapsed >= this.thresholdMs) {
        this.logger.warn(
          `Slow request: ${req.method} ${req.originalUrl} took ${elapsed}ms (threshold: ${this.thresholdMs}ms)`,
        );
      }
    });

    next();
  }
}
