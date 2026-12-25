'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { formatLocalTime } from '@/lib/utils';

interface AlertItem {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  channel: { id: string; title: string } | null;
}

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const loadAlerts = useCallback(async () => {
    const res = await fetch('/api/alerts', { cache: 'no-store' });
    const data = await res.json();
    setAlerts(data.alerts || []);
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const markAllRead = async () => {
    await fetch('/api/alerts', { method: 'PATCH', body: JSON.stringify({}) });
    await loadAlerts();
  };

  return (
    <MissionShell unreadAlerts={alerts.filter((a) => !a.isRead).length}>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-on-surface">
              Alerts & Activity Center
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Upload deadline warnings, overdue alerts, and target completion logs.
            </p>
          </div>
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-surface-container-high border border-outline-variant hover:border-primary-container font-mono text-xs"
          >
            <CheckCheck className="w-4 h-4 text-primary-container" />
            <span>Mark All Read</span>
          </button>
        </div>

        <GlassCard>
          {alerts.length === 0 ? (
            <div className="py-12 text-center text-sm text-on-surface-variant">
              <Bell className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No notifications recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((a) => (
                <div
                  key={a.id}
                  className={`p-4 rounded-xl border transition-all ${
                    a.isRead
                      ? 'bg-surface-container-low/50 border-outline-variant/40 opacity-75'
                      : 'bg-surface-container-low border-primary-container/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded ${
                          a.severity === 'CRITICAL'
                            ? 'bg-error-container text-error'
                            : a.severity === 'WARNING'
                            ? 'bg-amber-500/20 text-amber-300'
                            : a.severity === 'SUCCESS'
                            ? 'bg-tertiary-fixed-dim/20 text-tertiary-fixed-dim'
                            : 'bg-primary-container/15 text-primary-container'
                        }`}
                      >
                        {a.severity}
                      </span>
                      {a.channel && (
                        <span className="font-mono text-xs text-primary">{a.channel.title}</span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {formatLocalTime(a.createdAt)}
                    </span>
                  </div>
                  <div className="font-display font-semibold text-sm text-on-surface">{a.title}</div>
                  <div className="text-xs text-on-surface-variant mt-0.5">{a.message}</div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      </div>
    </MissionShell>
  );
}
