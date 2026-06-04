import { Injectable } from '@nestjs/common';

export interface BasicHealth {
  status: string;
  service: string;
  timestamp: string;
  uptime_seconds: number;
}

export interface LivenessHealth {
  status: string;
}

export interface ReadinessHealth {
  status: string;
  components: Record<string, string>;
}

export interface ComponentHealth {
  status: string;
  message?: string;
  latency_ms?: number;
  [key: string]: unknown;
}

export interface DetailedHealth {
  status: string;
  timestamp: string;
  uptime_seconds: number;
  components: Record<string, ComponentHealth>;
}

@Injectable()
export class HealthService {
  private readonly startTime = Date.now();
  private readonly serviceName = 'Pixel Backend';

  getBasicHealth(): BasicHealth {
    return {
      status: 'healthy',
      service: this.serviceName,
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor((Date.now() - this.startTime) / 1000),
    };
  }

  getLiveness(): LivenessHealth {
    return { status: 'alive' };
  }

  /**
   * Readiness probe — checks downstream dependencies.
   *
   * Phase 0 stub: reports all-ready until Prisma + Redis are wired.
   * Phase 1 must replace stubs with real checks: Prisma `$queryRaw\`SELECT 1\``,
   * Redis PING, task queue depth. Match Python's 1008 "not ready" code shape
   * when any component fails (see /api/v1/health/ready in Python backend).
   */
  getReadiness(): ReadinessHealth {
    return {
      status: 'ready',
      components: {
        database: 'ready',
        redis: 'ready',
        task_manager: 'ready',
      },
    };
  }

  /**
   * Detailed health — per-component status with latency + metadata.
   *
   * Phase 0 stub. Phase 1 must add real probes mirroring Python's
   * /health/detailed: database connection + pool stats, redis connection,
   * task manager queue stats, model registry counts, ai_services reachability.
   */
  getDetailedHealth(): DetailedHealth {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime_seconds: Math.floor((Date.now() - this.startTime) / 1000),
      components: {
        database: { status: 'healthy', message: 'stub — wire Prisma in Phase 1' },
        redis: { status: 'healthy', message: 'stub — wire Redis in Phase 1' },
        task_manager: { status: 'healthy', message: 'stub — wire BullMQ in Phase 1' },
        model_registry: { status: 'healthy', total_models: 0 },
      },
    };
  }
}
