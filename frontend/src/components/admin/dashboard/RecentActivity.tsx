'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { pixelClass } from '@/components/ui/pixel-primitives';
import { cn } from '@/utils';
import {
  UserPlus,
  FolderPlus,
  CheckSquare,
  Zap,
  Settings,
  AlertCircle,
} from 'lucide-react';

interface ActivityItem {
  id: string;
  type: 'user_created' | 'project_created' | 'task_completed' | 'generation_started' | 'system' | 'error';
  title: string;
  description?: string;
  timestamp: string;
  user?: {
    id: string;
    username: string;
  };
}

interface RecentActivityProps {
  activities?: ActivityItem[];
  isLoading: boolean;
}

const activityIcons = {
  user_created: { icon: UserPlus, color: 'text-[#2eb7f0]' },
  project_created: { icon: FolderPlus, color: 'text-emerald-300' },
  task_completed: { icon: CheckSquare, color: 'text-amber-300' },
  generation_started: { icon: Zap, color: 'text-violet-300' },
  system: { icon: Settings, color: 'text-zinc-400' },
  error: { icon: AlertCircle, color: 'text-red-300' },
};

function formatRelativeTime(timestamp: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 60) {
    return '刚刚';
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60);
    return `${minutes} 分钟前`;
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600);
    return `${hours} 小时前`;
  } else if (diffInSeconds < 604800) {
    const days = Math.floor(diffInSeconds / 86400);
    return `${days} 天前`;
  } else {
    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
    });
  }
}

export function RecentActivity({ activities, isLoading }: RecentActivityProps) {
  return (
    <Card className={cn("h-full rounded-2xl bg-transparent", pixelClass.surface)}>
      <CardHeader>
        <CardTitle className="text-base font-semibold text-white">最近活动</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-start gap-4">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : activities && activities.length > 0 ? (
          <ScrollArea className="h-[400px] pr-4">
            <div className="space-y-4">
              {activities.map((activity) => {
                const { icon: Icon, color } = activityIcons[activity.type];

                return (
                  <div key={activity.id} className="flex items-start gap-4">
                    <div className="shrink-0 rounded-full bg-white/[0.065] p-2">
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-zinc-100">
                        {activity.title}
                      </p>
                      {activity.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-500">
                          {activity.description}
                        </p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-zinc-500">
                          {formatRelativeTime(activity.timestamp)}
                        </span>
                        {activity.user && (
                          <>
                            <span className="text-xs text-zinc-600">·</span>
                            <span className="text-xs text-zinc-500">
                              {activity.user.username}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        ) : (
          <div className="flex h-[200px] flex-col items-center justify-center text-zinc-500">
            <AlertCircle className="h-8 w-8 mb-2 opacity-50" />
            <p className="text-sm">暂无活动记录</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
