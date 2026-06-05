import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/**
 * Restricts a route or controller to callers whose JWT carries at least one
 * of the listed roles. `is_superuser` always bypasses the check.
 *
 * @example
 *   @Roles('superuser')
 *   @Controller('v1/admin/users')
 *   export class AdminUsersController {}
 */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
