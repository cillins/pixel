import type { User } from '@/lib/api/auth';

export function canAccessAdmin(user: User | null | undefined): boolean {
  return Boolean(user?.isSuperuser);
}
