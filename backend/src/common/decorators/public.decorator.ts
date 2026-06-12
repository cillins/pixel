import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route or controller as not requiring authentication. The global
 * JwtAuthGuard will short-circuit on this metadata. Use sparingly — only
 * for genuinely public endpoints (register, login, health, docs).
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
