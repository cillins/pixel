'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuthStore } from '@/lib/store/authStore';
import { Loader2 } from 'lucide-react';
import { canAccessAdmin } from '@/lib/auth/authorization';
import { PixelLogo, PixelPage } from '@/components/ui/pixel-primitives';

interface AdminRouteGuardProps {
  children: React.ReactNode;
}

/**
 * Admin Route Guard Component
 *
 * Protects admin routes by checking if the user is authenticated
 * and has admin privileges (is_superuser or has 'admin' permission).
 */
export function AdminRouteGuard({ children }: AdminRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, isLoading, hasHydrated, user } = useAuthStore();

  useEffect(() => {
    // Only redirect after hydration is complete
    if (hasHydrated && !isLoading) {
      if (status === 'anonymous') {
        // Redirect to login with return URL
        const loginUrl = `/login?redirect=${encodeURIComponent(pathname)}`;
        router.push(loginUrl);
      } else if (status === 'authenticated' && !canAccessAdmin(user)) {
        // User is authenticated but not an admin - redirect to home
        router.push('/');
      }
    }
  }, [status, isLoading, hasHydrated, router, pathname, user]);

  // Show loading state while hydrating or checking authentication
  if (!hasHydrated || isLoading || status === 'idle') {
    return (
      <PixelPage dotted className="flex items-center justify-center">
        <div className="flex items-center gap-4 text-zinc-400">
          <PixelLogo showText={false} />
          <Loader2 className="h-5 w-5 animate-spin text-[#2eb7f0]" />
        </div>
      </PixelPage>
    );
  }

  // Only render children if authenticated and admin
  if (status !== 'authenticated') {
    return null;
  }

  // Check admin permission
  const isAdmin = canAccessAdmin(user);
  if (!isAdmin) {
    return null;
  }

  return <>{children}</>;
}

export default AdminRouteGuard;
