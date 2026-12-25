import React from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  glow?: boolean;
}

export function GlassCard({ className, glow = false, children, ...props }: GlassCardProps) {
  return (
    <div
      className={cn(
        'glass-panel border border-outline-variant/80 rounded-xl p-5 relative overflow-hidden transition-all',
        glow && 'hover:border-primary-container/60 hover:neon-glow-cyan',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
