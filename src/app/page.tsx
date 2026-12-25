'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Tv,
  Users,
  Eye,
  Video as VideoIcon,
  Plus,
  ExternalLink,
  Bell,
  Activity,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { CountdownBadge } from '@/components/CountdownBadge';
import { AddChannelModal } from '@/components/AddChannelModal';
import { formatCompactNumber, formatLocalTime } from '@/lib/utils';

interface DashboardData {
  kpis: {
    totalChannels: number;
    totalSubscribers: number;
    totalViews: number;
    totalTrackedVideos: number;
    totalTodayUploads: number;
    totalDailyTarget: number;
    remainingUploads: number;
    progressPercent: number;
    lastSyncedAt: string | null;
  };
  channels: Array<{
    id: string;
    youtubeChannelId: string;
    handle: string | null;
    title: string;
    avatarUrl: string | null;
    nicheTag: string;
    subscriberCount: number | null;
    totalViews: number | null;
    dailyUploadTarget: number;
    targetUploadTime: string;
    timezone: string;
    syncStatus: string;
    todayUploads: number;
  }>;
  weeklyChart: Array<{ date: string; day: string; uploads: number; views: number }>;
  recentVideos: Array<{
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    publishedAt: string;
    viewCount: number;
    channel: { id: string; title: string; timezone: string };
  }>;
  alerts: Array<{
    id: string;
    severity: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
  }>;
  unreadAlertsCount: number;
  settings: {
    autoSyncIntervalMinutes: number;
    browserNotificationsEnabled: boolean;
  };
}

export default function CommandDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load dashboard');
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSyncAll = useCallback(async () => {
    setIsSyncing(true);
    try {
      await fetch('/api/sync', { method: 'POST' });
      await loadDashboard();
    } finally {
      setIsSyncing(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Background auto-sync interval
  useEffect(() => {
    const minutes = data?.settings?.autoSyncIntervalMinutes || 30;
    const interval = setInterval(() => {
      handleSyncAll();
    }, minutes * 60 * 1000);
    return () => clearInterval(interval);
  }, [data?.settings?.autoSyncIntervalMinutes, handleSyncAll]);

  const kpis = data?.kpis;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - ((kpis?.progressPercent ?? 0) / 100) * ringCircumference;

  return (
    <MissionShell
      unreadAlerts={data?.unreadAlertsCount ?? 0}
      activeChannelsCount={kpis?.totalChannels ?? 0}
      onSyncAll={handleSyncAll}
      isSyncing={isSyncing}
    >
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] bg-primary-container/10 text-primary-container px-2.5 py-0.5 rounded border border-primary-container/30">
                TELEMETRY ACTIVE
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                NO-API RSS + PUBLIC SYNC
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold text-on-surface mt-1">
              Command Dashboard
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-4 py-2.5 rounded-xl font-mono text-xs font-semibold hover:brightness-110 transition-all shadow-lg shadow-primary-container/20"
            >
              <Plus className="w-4 h-4" />
              <span>Add Channel</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-error-container/40 border border-error/40 text-error font-mono text-xs">
            {error}
          </div>
        )}

        {/* TOP KPI BENTO ROW */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Total Channels
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : kpis?.totalChannels ?? 0}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Tv className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-tertiary-fixed-dim">
              Active tracked nodes
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Total Subscribers
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : formatCompactNumber(kpis?.totalSubscribers)}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-on-surface-variant">
              Across all connected channels
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Total Views
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : formatCompactNumber(kpis?.totalViews)}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Eye className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-on-surface-variant">
              Cumulative channel views
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Tracked Videos
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : kpis?.totalTrackedVideos ?? 0}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <VideoIcon className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-tertiary-fixed-dim">
              Stored in local database
            </div>
          </GlassCard>
        </div>

        {/* MIDDLE ROW: DAILY UPLOAD TARGET + CHANNEL TIMERS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Daily Upload Target Donut */}
          <GlassCard className="flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-on-surface">
                Daily Upload Target
              </h2>
              <span className="font-mono text-xs text-primary-container">TODAY</span>
            </div>

            <div className="flex items-center gap-6 my-2">
              <div className="relative w-28 h-28 flex-shrink-0">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="#242a3a"
                    strokeWidth="9"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r={ringRadius}
                    fill="none"
                    stroke="#00f3ff"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-xl font-bold text-on-surface">
                    {kpis?.progressPercent ?? 0}%
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-variant">
                    {kpis?.totalTodayUploads ?? 0}/{kpis?.totalDailyTarget ?? 0}
                  </span>
                </div>
              </div>

              <div className="space-y-2 font-mono text-xs">
                <div className="flex items-center gap-2 text-tertiary-fixed-dim">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Completed: {kpis?.totalTodayUploads ?? 0}</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant">
                  <AlertTriangle className="w-4 h-4 text-amber-300" />
                  <span>Remaining: {kpis?.remainingUploads ?? 0}</span>
                </div>
                <div className="text-[11px] text-on-surface-variant pt-1">
                  Last Sync:{' '}
                  {kpis?.lastSyncedAt
                    ? formatLocalTime(kpis.lastSyncedAt)
                    : 'Not synced yet'}
                </div>
              </div>
            </div>

            <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-primary-container transition-all duration-500"
                style={{ width: `${kpis?.progressPercent ?? 0}%` }}
              />
            </div>
          </GlassCard>

          {/* Channel Timers & Today Progress */}
          <GlassCard className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  Channel Upload Control & Timers
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Live countdown to each channel&apos;s daily upload deadline
                </p>
              </div>
              <Link
                href="/targets"
                className="font-mono text-xs text-primary-container hover:underline"
              >
                Configure Targets →
              </Link>
            </div>

            {!data?.channels?.length ? (
              <div className="text-center py-8 border border-dashed border-outline-variant rounded-xl">
                <p className="text-sm text-on-surface-variant mb-3">
                  No channels connected yet. Add your first YouTube channel!
                </p>
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="inline-flex items-center gap-1.5 bg-primary-container text-on-primary-container px-4 py-2 rounded-xl font-mono text-xs font-semibold"
                >
                  <Plus className="w-4 h-4" /> Add Channel
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {data.channels.map((ch) => {
                  const pct = Math.min(
                    100,
                    Math.round((ch.todayUploads / Math.max(1, ch.dailyUploadTarget)) * 100)
                  );
                  return (
                    <div
                      key={ch.id}
                      className="bg-surface-container-low border border-outline-variant/70 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={
                            ch.avatarUrl ||
                            `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.title)}&background=080e1d&color=00f3ff`
                          }
                          alt={ch.title}
                          className="w-10 h-10 rounded-xl object-cover border border-outline-variant flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/channels/${ch.id}`}
                            className="font-display font-semibold text-sm text-on-surface hover:text-primary-container truncate block"
                          >
                            {ch.title}
                          </Link>
                          <div className="font-mono text-[11px] text-on-surface-variant">
                            {formatCompactNumber(ch.subscriberCount)} subs • Target{' '}
                            {ch.todayUploads}/{ch.dailyUploadTarget} @ {ch.targetUploadTime}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 flex-shrink-0">
                        <div className="w-24 hidden md:block">
                          <div className="w-full h-1.5 bg-surface-container-highest rounded-full overflow-hidden">
                            <div
                              className="h-full bg-tertiary-fixed-dim rounded-full transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <CountdownBadge
                          targetUploadTime={ch.targetUploadTime}
                          todayUploads={ch.todayUploads}
                          dailyUploadTarget={ch.dailyUploadTarget}
                          timezone={ch.timezone}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>

        {/* WEEKLY CHART + ALERTS / RECENT UPLOADS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <GlassCard className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  7-Day Upload Velocity
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Total videos published per day across all tracked channels
                </p>
              </div>
              <Activity className="w-5 h-5 text-primary-container" />
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data?.weeklyChart || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#242a3a" vertical={false} />
                  <XAxis
                    dataKey="day"
                    stroke="#849495"
                    tick={{ fill: '#b9cacb', fontSize: 11, fontFamily: 'monospace' }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="#849495"
                    tick={{ fill: '#b9cacb', fontSize: 11, fontFamily: 'monospace' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080e1d',
                      borderColor: '#00f3ff',
                      borderRadius: '10px',
                      color: '#dde2f8',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="uploads" name="Uploads" fill="#00f3ff" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-on-surface">
                System Alerts
              </h2>
              <Bell className="w-4 h-4 text-primary-container" />
            </div>

            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {!data?.alerts?.length ? (
                <p className="text-xs text-on-surface-variant py-6 text-center">
                  No alerts yet. Everything is nominal.
                </p>
              ) : (
                data.alerts.slice(0, 6).map((alert) => (
                  <div
                    key={alert.id}
                    className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/60 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                          alert.severity === 'CRITICAL'
                            ? 'bg-error-container text-error'
                            : alert.severity === 'WARNING'
                            ? 'bg-amber-500/20 text-amber-300'
                            : alert.severity === 'SUCCESS'
                            ? 'bg-tertiary-fixed-dim/20 text-tertiary-fixed-dim'
                            : 'bg-primary-container/15 text-primary-container'
                        }`}
                      >
                        {alert.severity}
                      </span>
                      <span className="font-mono text-[10px] text-on-surface-variant">
                        {formatLocalTime(alert.createdAt)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-on-surface">{alert.title}</div>
                    <div className="text-[11px] text-on-surface-variant">{alert.message}</div>
                  </div>
                ))
              )}
            </div>
          </GlassCard>
        </div>

        {/* RECENT VIDEOS TABLE */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-on-surface">
              Recent Channel Uploads
            </h2>
            <span className="font-mono text-xs text-on-surface-variant">
              Latest {data?.recentVideos?.length ?? 0} videos
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant font-mono text-[11px] text-on-surface-variant uppercase">
                  <th className="py-2.5 px-3">Video</th>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">Published (IST)</th>
                  <th className="py-2.5 px-3">Views</th>
                  <th className="py-2.5 px-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40 text-sm">
                {data?.recentVideos?.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-container-low/60">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3">
                        {v.thumbnailUrl && (
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            className="w-14 h-8 rounded object-cover border border-outline-variant flex-shrink-0"
                          />
                        )}
                        <span className="font-medium text-on-surface line-clamp-1">
                          {v.title}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-primary">
                      {v.channel.title}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-on-surface-variant">
                      {formatLocalTime(v.publishedAt, v.channel.timezone)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-xs text-on-surface">
                      {formatCompactNumber(v.viewCount)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <a
                        href={v.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-primary-container hover:underline"
                      >
                        Watch <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>

      <AddChannelModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={loadDashboard}
      />
    </MissionShell>
  );
}
