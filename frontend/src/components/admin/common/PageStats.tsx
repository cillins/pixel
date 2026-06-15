'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { pixelClass } from '@/components/ui/pixel-primitives';

interface PageStatsProps {
  children: ReactNode;
  className?: string;
  columns?: 2 | 3 | 4 | 5 | 6;
}

export function PageStats({ children, className, columns = 4 }: PageStatsProps) {
  const columnClasses = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5',
    6: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6',
  };

  return (
    <div className={cn('grid gap-4', columnClasses[columns], className)}>
      {children}
    </div>
  );
}

interface PageStatCardProps {
  title: string;
  value: string | number;
  icon?: ReactNode;
  description?: string;
  loading?: boolean;
  trend?: {
    value: number;
    label: string;
    positive?: boolean;
  };
  className?: string;
}

export function PageStatCard({
  title,
  value,
  icon,
  description,
  loading,
  trend,
  className,
}: PageStatCardProps) {
  return (
    <Card className={cn('rounded-2xl bg-transparent transition-colors hover:bg-white/[0.025]', pixelClass.surface, className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-zinc-500">{title}</CardTitle>
        {icon && <div className="rounded-full bg-white/[0.065] p-2 text-zinc-300">{icon}</div>}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="text-2xl font-semibold text-white">{value}</div>
        )}
        {description && (
          <p className="mt-1 text-xs text-zinc-500">{description}</p>
        )}
        {trend && (
          <p className="text-xs mt-1">
            <span className={trend.positive ? 'text-green-500' : 'text-red-500'}>
              {trend.positive ? '↑' : '↓'} {Math.abs(trend.value)}%
            </span>
            {' '}{trend.label}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default PageStats;
