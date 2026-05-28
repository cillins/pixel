import type { QueryClient } from '@tanstack/react-query';

let queryClient: QueryClient | null = null;

/**
 * Register the QueryClient instance (called by QueryProvider on mount).
 */
export function setQueryClient(qc: QueryClient | null): void {
  queryClient = qc;
}

/**
 * Get the registered QueryClient.
 * Returns null during SSR or before QueryProvider mounts.
 */
export function getQueryClient(): QueryClient | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return queryClient;
}
