import * as Sentry from '@sentry/node';

/**
 * Phase 0.7 — Sentry initialisation.
 *
 * Mirrors the Python backend's sentry-sdk init in backend/src/main.py:
 *   - reads SENTRY_DSN from env
 *   - traces_sample_rate 0.1 in production, 1.0 elsewhere
 *   - send_default_pii=False
 *   - environment = NODE_ENV (defaults to "development")
 *
 * Sentry v10 deprecated the explicit `nestIntegration` import — http + express
 * patches plus the auto-instrumentation provided by @opentelemetry cover
 * NestJS's call surface. Profiling is opt-in for Phase 1.
 */
export function initSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) {
    console.warn('[sentry] SENTRY_DSN not set — error reporting disabled');
    return;
  }
  const environment = process.env.NODE_ENV ?? 'development';
  const tracesSampleRate = environment === 'production' ? 0.1 : 1.0;
  Sentry.init({
    dsn,
    environment,
    tracesSampleRate,
    sendDefaultPii: false,
    integrations: [Sentry.httpIntegration(), Sentry.expressIntegration()],
  });
  console.log(`[sentry] initialised env=${environment} rate=${tracesSampleRate}`);
}
