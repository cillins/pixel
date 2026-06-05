import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { JwtClaims } from '../../modules/auth/auth.service';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    // No @Roles() decorator → any authenticated user is fine. JwtAuthGuard
    // has already verified the token by this point.
    if (!required || required.length === 0) {
      return true;
    }
    const user = context
      .switchToHttp()
      .getRequest<Request & { user?: JwtClaims }>()
      .user;
    if (!user) {
      // Defense in depth — JwtAuthGuard should have rejected this already.
      throw new ForbiddenException({
        code: '4030',
        message: 'No authenticated user on request',
      });
    }
    if (user.is_superuser) {
      return true;
    }
    const userRoles = user.roles ?? [];
    const ok = required.some((r) => userRoles.includes(r));
    if (!ok) {
      throw new ForbiddenException({
        code: '4030',
        message: 'Insufficient role',
      });
    }
    return true;
  }
}
