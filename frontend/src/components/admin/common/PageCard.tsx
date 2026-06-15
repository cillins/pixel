'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { pixelClass } from '@/components/ui/pixel-primitives';

interface PageCardProps {
  children: ReactNode;
  className?: string;
  title?: string;
  description?: string;
  icon?: ReactNode;
  headerActions?: ReactNode;
  noHeaderPadding?: boolean;
}

export function PageCard({
  children,
  className,
  title,
  description,
  icon,
  headerActions,
  noHeaderPadding = false,
}: PageCardProps) {
  const hasHeader = title || description || icon || headerActions;

  return (
    <Card className={cn('rounded-2xl bg-transparent transition-colors hover:bg-white/[0.025]', pixelClass.surface, className)}>
      {hasHeader && (
        <CardHeader className={cn(
          'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4',
          noHeaderPadding && 'pb-0'
        )}>
          <div>
            {title && (
              <CardTitle className={cn(
                'flex items-center gap-2 text-white',
                description ? 'text-base font-semibold' : 'text-lg font-semibold'
              )}>
                {icon && <span className="text-zinc-500">{icon}</span>}
                {title}
              </CardTitle>
            )}
            {description && (
              <CardDescription className="mt-1 text-zinc-500">{description}</CardDescription>
            )}
          </div>
          {headerActions && (
            <div className="flex items-center gap-2">
              {headerActions}
            </div>
          )}
        </CardHeader>
      )}
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export default PageCard;
