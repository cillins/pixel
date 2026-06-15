'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { pixelClass } from '@/components/ui/pixel-primitives';
import { cn } from '@/utils';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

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
    <Card className={cn("h-full rounded-2xl bg-transparent", pixelClass.surface)}>
      <CardHeader>
        <CardTitle className="text-base font-semibold text-white">活动趋势</CardTitle>
      </CardHeader>
      <CardContent className="h-[calc(100%-64px)]">
        {isLoading ? (
          <div className="h-[400px] flex items-center justify-center">
            <Skeleton className="h-full w-full" />
          </div>
        ) : (
          <div className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={data}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2eb7f0" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2eb7f0" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorProjects" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorTasks" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(255,255,255,0.08)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={32}
                  tickFormatter={(value: string) => {
                    const date = new Date(value);
                    return date.toLocaleDateString('zh-CN', {
                      month: 'short',
                      day: 'numeric',
                    });
                  }}
                  tick={{ fill: '#71717a', fontSize: 12 }}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  tick={{ fill: '#71717a', fontSize: 12 }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-xl border border-white/12 bg-[#202020]/95 p-3 shadow-2xl backdrop-blur-xl">
                          <div className="text-sm font-medium text-white">
                            {new Date(label || '').toLocaleDateString('zh-CN', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            })}
                          </div>
                          <div className="mt-2 space-y-1">
                            {payload.map((entry) => (
                              <div
                                key={entry.name}
                                className="flex items-center gap-2 text-xs"
                              >
                                <div
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: entry.color ?? entry.fill }}
                                />
                                <span className="text-zinc-500">
                                  {entry.name === 'users' && '用户'}
                                  {entry.name === 'projects' && '项目'}
                                  {entry.name === 'tasks' && '任务'}
                                </span>
                                <span className="font-medium text-white">
                                  {entry.value}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="users"
                  name="users"
                  stroke="#2eb7f0"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorUsers)"
                />
                <Area
                  type="monotone"
                  dataKey="projects"
                  name="projects"
                  stroke="#10b981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorProjects)"
                />
                <Area
                  type="monotone"
                  dataKey="tasks"
                  name="tasks"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorTasks)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
