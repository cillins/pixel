import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { JwtClaims } from './auth.service';

/**
 * Resolves the JWT claims attached by JwtAuthGuard. Returns `null` when the
 * guard did not run (i.e. the route is public). For protected routes the
 * value is non-null.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtClaims | null => {
    const req = ctx.switchToHttp().getRequest<Request & { user?: JwtClaims }>();
    return req.user ?? null;
  },
);
