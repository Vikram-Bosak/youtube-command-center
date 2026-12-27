'use client';

import React, { useEffect, useState } from 'react';
import { computeTargetCountdown } from '@/lib/utils';
import { Clock, CheckCircle2, AlertTriangle } from 'lucide-react';

interface CountdownBadgeProps {
  targetUploadTime: string;
  todayUploads: number;
  dailyUploadTarget: number;
  timezone?: string;
}

export function CountdownBadge({
  targetUploadTime,
  todayUploads,
  dailyUploadTarget,
  timezone = 'Asia/Kolkata',
}: CountdownBadgeProps) {
  const [state, setState] = useState(() =>
    computeTargetCountdown(targetUploadTime, todayUploads, dailyUploadTarget, timezone)
  );

  useEffect(() => {
    setState(computeTargetCountdown(targetUploadTime, todayUploads, dailyUploadTarget, timezone));
    const timer = setInterval(() => {
      setState(computeTargetCountdown(targetUploadTime, todayUploads, dailyUploadTarget, timezone));
    }, 1000);
    return () => clearInterval(timer);
  }, [targetUploadTime, todayUploads, dailyUploadTarget, timezone]);

  if (todayUploads >= dailyUploadTarget) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded-lg bg-tertiary-fixed-dim/10 text-tertiary-fixed-dim border border-tertiary-fixed-dim/30">
        <CheckCircle2 className="w-3.5 h-3.5" />
        TARGET MET
      </span>
    );
  }

  if (state.isPartialDone) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded-lg bg-tertiary-fixed-dim/10 text-tertiary-fixed-dim border border-tertiary-fixed-dim/30">
        <CheckCircle2 className="w-3.5 h-3.5" />
        {state.label}
      </span>
    );
  }

  if (state.isOverdue) {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded-lg bg-error-container/40 text-error border border-error/40 animate-pulse">
        <AlertTriangle className="w-3.5 h-3.5" />
        {state.label}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-xs px-2.5 py-1 rounded-lg border ${
        state.isApproaching
          ? 'bg-amber-500/15 text-amber-300 border-amber-400/40'
          : state.isWindowOpen
          ? 'bg-primary-container/15 text-primary-container border-primary-container/50'
          : 'bg-surface-container-high text-on-surface-variant border-outline-variant'
      }`}
    >
      <Clock className="w-3.5 h-3.5" />
      {state.label}
    </span>
  );
}
