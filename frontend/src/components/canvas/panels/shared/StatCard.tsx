import React from 'react';

export function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-background border border-border rounded-lg p-4 flex flex-col items-center justify-center">
      <span className="text-xl font-bold text-foreground mb-1">{value}</span>
      <span className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</span>
    </div>
  );
}
