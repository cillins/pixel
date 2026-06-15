
import React from 'react';
import { Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/utils';
import { pixelClass } from '@/components/ui/pixel-primitives';

interface CreateProjectCardProps {
  onClick: () => void;
  className?: string;
  label?: string;
}

export function CreateProjectCard({ onClick, className, label = '新建项目' }: CreateProjectCardProps) {
  return (
    <Card 
      onClick={onClick}
      className={cn(
        "group relative flex h-[204px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[20px] p-2.5 transition-colors hover:border-white/24 hover:bg-[#242424]",
        pixelClass.surface,
        className
      )}
    >
      <div className="absolute inset-2.5 rounded-xl border border-white/5 bg-white/[0.025]" />
      <div className="z-10 flex flex-col items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 group-hover:scale-105">
          <Plus size={22} strokeWidth={2.6} />
        </div>
        <span className="text-sm font-semibold text-zinc-200 transition-colors group-hover:text-white">{label}</span>
      </div>
    </Card>
  );
}
