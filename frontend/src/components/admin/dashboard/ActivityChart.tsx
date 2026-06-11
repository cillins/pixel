'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import dynamic from 'next/dynamic';

const ActivityChartCanvas = dynamic(
  () => import('./ActivityChartCanvas').then(mod => ({ default: mod.ActivityChartCanvas })),
  { ssr: false, loading: () => <Skeleton className="h-[400px] w-full" /> }
);

interface ActivityDataPoint {
  date: string;
  users: number;
  projects: number;
  tasks: number;
}

interface ActivityChartProps {
  data?: ActivityDataPoint[];
  isLoading: boolean;
}

export function ActivityChart({ data, isLoading }: ActivityChartProps) {
  return (
    <Card className="h-full rounded-xl border-border/40 shadow-sm">
      <CardHeader>
        <CardTitle>活动趋势</CardTitle>
      </CardHeader>
      <CardContent className="h-[calc(100%-64px)]">
        {isLoading ? (
          <div className="h-[400px] flex items-center justify-center">
            <Skeleton className="h-full w-full" />
          </div>
        ) : (
          <ActivityChartCanvas data={data} />
        )}
      </CardContent>
    </Card>
  );
}
