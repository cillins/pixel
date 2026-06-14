
import React from 'react';
import { Plus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/utils';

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
        "group relative flex h-[244px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-[18px] border border-white/10 bg-[#202020] p-3 transition-all hover:border-white/20 hover:bg-[#242424]",
        className
      )}
    >
      <div className="absolute inset-3 rounded-[14px] border border-white/5 bg-white/[0.025]" />
      <div className="z-10 flex flex-col items-center gap-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 group-hover:scale-105">
          <Plus size={26} strokeWidth={2.6} />
        </div>
        <span className="text-base font-semibold text-zinc-200 transition-colors group-hover:text-white">{label}</span>
      </div>
    </Card>
  );
}
