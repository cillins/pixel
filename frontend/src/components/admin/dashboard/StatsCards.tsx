'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Users, FolderKanban, CheckSquare, Zap } from 'lucide-react';
import { pixelClass } from '@/components/ui/pixel-primitives';
import { cn } from '@/utils';

interface DashboardStats {
  totalUsers: number;
  totalProjects: number;
  totalTasks: number;
  activeTasks: number;
  pendingTasks: number;
  failedTasks: number;
  completedTasks: number;
}

interface StatsCardsProps {
  stats?: DashboardStats;
  isLoading: boolean;
}

const statItems = [
  {
    key: 'totalUsers' as const,
    label: '总用户数',
    icon: Users,
    color: 'text-[#2eb7f0]',
  },
  {
    key: 'totalProjects' as const,
    label: '总项目数',
    icon: FolderKanban,
    color: 'text-emerald-300',
  },
  {
    key: 'totalTasks' as const,
    label: '总任务数',
    icon: CheckSquare,
    color: 'text-amber-300',
  },
  {
    key: 'activeTasks' as const,
    label: '活跃任务',
    icon: Zap,
    color: 'text-violet-300',
  },
];

export function StatsCards({ stats, isLoading }: StatsCardsProps) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {statItems.map((item) => {
        const Icon = item.icon;
        const value = stats?.[item.key] ?? 0;

        return (
          <Card key={item.key} className={cn("rounded-2xl bg-transparent transition-colors hover:bg-white/[0.025]", pixelClass.surface)}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-zinc-500">
                {item.label}
              </CardTitle>
              <div className="rounded-full bg-white/[0.065] p-2">
                <Icon className={`h-4 w-4 ${item.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <div className="text-2xl font-semibold text-white">{value.toLocaleString()}</div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
