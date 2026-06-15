'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { pixelClass } from '@/components/ui/pixel-primitives';
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  ListTodo,
  Settings,
  ArrowLeft,
  Database,
  FileText,
} from 'lucide-react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const navItems: NavItem[] = [
  { label: '概览', href: '/admin/dashboard', icon: LayoutDashboard },
  { label: '用户管理', href: '/admin/users', icon: Users },
  { label: '项目管理', href: '/admin/projects', icon: FolderKanban },
  { label: '任务管理', href: '/admin/tasks', icon: ListTodo },
  { label: '存储管理', href: '/admin/storage', icon: Database },
  { label: '审计日志', href: '/admin/audit-logs', icon: FileText },
  { label: '系统设置', href: '/admin/settings', icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-[248px] shrink-0 flex-col overflow-hidden border-r border-white/8 bg-[#151516]/88 backdrop-blur-xl">
      {/* Navigation - 可滚动 */}
      <nav className="flex-1 overflow-y-auto px-3 py-5">
        <ul className="space-y-1.5">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? pixelClass.controlActive
                      : 'text-zinc-500 hover:bg-white/[0.055] hover:text-zinc-100'
                  )}
                >
                  <Icon className="h-4 w-4" strokeWidth={2.2} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Back to App - 固定在底部 */}
      <div className="shrink-0 border-t border-white/8 p-3">
        <Link
          href="/"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-500 transition-colors hover:bg-white/[0.055] hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2.2} />
          返回应用
        </Link>
      </div>
    </aside>
  );
}

export default AdminSidebar;
