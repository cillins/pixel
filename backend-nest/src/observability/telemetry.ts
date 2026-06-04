import { NodeSDK } from '@opentelemetry/sdk-node';
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-grpc';
import { resourceFromAttributes } from '@opentelemetry/resources';
import { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } from '@opentelemetry/semantic-conventions';

/**
 * Phase 0.7 — OpenTelemetry SDK init.
 *
 * Mirrors backend/src/main.py's opentelemetry setup:
 *   - service.name = "pixel-backend" (matches Python backend)
 *   - exporter: OTLP gRPC at OTEL_EXPORTER_OTLP_ENDPOINT (default localhost:4317)
 *   - auto-instrumentation: http, express, nestjs, prisma, redis
 *
 * If OTEL_EXPORTER_OTLP_ENDPOINT is unset, telemetry is left disabled —
 * OTel exporter throws on first request otherwise. Phase 1 will install
 * otel-collector in docker-compose for dev parity with Python.
 */
let sdk: NodeSDK | undefined;

export function initTelemetry(): void {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!endpoint) {
    console.warn('[otel] OTEL_EXPORTER_OTLP_ENDPOINT not set — tracing disabled');
    return;
  }
  sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: 'pixel-backend',
      [ATTR_SERVICE_VERSION]: process.env.npm_package_version ?? '0.1.0',
    }),
    traceExporter: new OTLPTraceExporter({ url: endpoint }),
    instrumentations: [
      getNodeAutoInstrumentations({
        // fs: too noisy (auto-loads model files etc); turn off
        '@opentelemetry/instrumentation-fs': { enabled: false },
      }),
    ],
  });
  sdk.start();
  console.log(`[otel] initialised endpoint=${endpoint}`);
}

export async function shutdownTelemetry(): Promise<void> {
  await sdk?.shutdown();
}
