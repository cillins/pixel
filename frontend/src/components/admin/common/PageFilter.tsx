'use client';

import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent } from '@/components/ui/card';
import { pixelClass } from '@/components/ui/pixel-primitives';

interface PageFilterProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'bordered' | 'ghost';
}

export function PageFilter({
  children,
  className,
  variant = 'default',
}: PageFilterProps) {
  const variants = {
    default: 'grid gap-4 rounded-2xl p-4',
    bordered: 'grid gap-4 rounded-2xl p-4',
    ghost: 'flex flex-wrap gap-4 items-end rounded-2xl border border-white/10 bg-white/[0.045] p-3',
  };

  if (variant === 'ghost') {
    return (
      <div className={cn(variants.ghost, className)}>
        {children}
      </div>
    );
  }

  return (
    <Card className={cn('bg-transparent', pixelClass.surface, className)}>
      <CardContent className={cn(variants[variant], 'p-4')}>
        {children}
      </CardContent>
    </Card>
  );
}

interface FilterGroupProps {
  children: ReactNode;
  className?: string;
}

export function FilterGroup({ children, className }: FilterGroupProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {children}
    </div>
  );
}

interface FilterLabelProps {
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}

export function FilterLabel({ children, htmlFor, className }: FilterLabelProps) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn('text-xs font-semibold leading-none text-zinc-500 peer-disabled:cursor-not-allowed peer-disabled:opacity-70', className)}
    >
      {children}
    </label>
  );
}

export default PageFilter;
