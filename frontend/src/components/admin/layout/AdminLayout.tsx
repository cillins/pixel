'use client';

import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { PixelPage } from '@/components/ui/pixel-primitives';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <PixelPage dotted className="h-screen flex flex-col overflow-hidden">
      {/* Fixed Top Header */}
      <AdminHeader />

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Fixed Left Sidebar */}
        <AdminSidebar />

        {/* Scrollable Right Content */}
        <main className="flex-1 overflow-auto">
          {children}
        </main>
      </div>
    </PixelPage>
  );
}

export default AdminLayout;
