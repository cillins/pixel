import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  OnModuleInit,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { Counter, Histogram, Registry, collectDefaultMetrics } from 'prom-client';

/**
 * Phase 0.7 — Prometheus metrics.
 *
 * Mirrors backend/src/middlewares/metrics.py:
 *   - default Node.js process metrics (collectDefaultMetrics)
 *   - http_requests_total{method, route, status}
 *   - http_request_duration_seconds{method, route, status} (Histogram)
 *   - process_resident_memory_bytes, nodejs_eventloop_lag_seconds etc.
 *
 * The Python backend also has custom task_manager counters; those will be
 * added in Phase 1 alongside the BullMQ task queue.
 */
@Injectable()
export class MetricsService implements OnModuleInit {
  readonly registry = new Registry();
  httpRequestsTotal!: Counter;
  httpRequestDuration!: Histogram;

  onModuleInit(): void {
    collectDefaultMetrics({ register: this.registry });
    this.httpRequestsTotal = new Counter({
      name: 'http_requests_total',
      help: 'Total HTTP requests',
      labelNames: ['method', 'route', 'status'],
      registers: [this.registry],
    });
    this.httpRequestDuration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'HTTP request duration in seconds',
      labelNames: ['method', 'route', 'status'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });
  }
}

/**
 * Per-request interceptor that records latency + count for every HTTP
 * request. Place in providers of a global module so it runs everywhere.
 */
@Injectable()
export class MetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();
    const method = req.method;
    const route = req.route?.path ?? req.url;
    const start = process.hrtime.bigint();
    return next.handle().pipe(
      tap({
        next: () => this.record(method, route, res.statusCode, start),
        error: () => this.record(method, route, res.statusCode ?? 500, start),
      }),
    );
  }
  private record(method: string, route: string, status: number, start: bigint): void {
    const seconds = Number(process.hrtime.bigint() - start) / 1e9;
    this.metrics.httpRequestsTotal.inc({ method, route, status: String(status) });
    this.metrics.httpRequestDuration.observe({ method, route, status: String(status) }, seconds);
  }
}
