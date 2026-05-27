import * as Sentry from '@sentry/nextjs';

Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV,

    // Capture 100% of errors in dev, 10% in production
    tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

    // Capture errors for 10% of transactions in production
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: process.env.NODE_ENV === 'production' ? 1.0 : 0,

    // Don't send PII (IP addresses, cookies, etc.)
    sendDefaultPii: false,

    // Filter out noisy errors
    ignoreErrors: [
        // User-initiated navigation aborts
        'AbortError',
        // Browser extensions
        'ResizeObserver loop limit exceeded',
        'ResizeObserver loop completed with undelivered notifications',
        // Network errors from flaky connections
        'Failed to fetch',
        'NetworkError',
        'Load failed',
    ],

    // Enable Sentry only when DSN is configured
    enabled: !!process.env.NEXT_PUBLIC_SENTRY_DSN,
});
