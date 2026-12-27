'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Tv,
  Users,
  Eye,
  Plus,
  ExternalLink,
  Bell,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Filter,
  Calendar,
  Search,
  ThumbsUp,
  ArrowUpDown,
  Flame,
  TrendingUp,
  Clock,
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
import {
  formatCompactNumber,
  formatLocalTime,
  getLocalDateString,
  USA_UPLOAD_SLOTS,
  getSlotCountdownLabel,
  formatIstAndEstHour,
} from '@/lib/utils';
import { apiGetDashboard, apiTriggerSync } from '@/lib/client-api';

interface ChannelSummary {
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
  yesterdayUploads?: number;
  subsGainedToday?: number;
  viewsGainedToday?: number;
  streakDays?: number;
}

interface VideoItem {
  id: string;
  title: string;
  url: string;
  thumbnailUrl: string | null;
  publishedAt: string;
  uploadDateLocal: string;
  viewCount: number;
  likeCount?: number;
  isShort?: boolean;
  viewsVelocity3h?: number;
  outlierScore?: number;
  isOutlier?: boolean;
  channel: {
    id: string;
    title: string;
    subscriberCount?: number | null;
    timezone: string;
  };
}

interface DailyMatrixRow {
  date: string;
  totalUploads: number;
  totalSubsGained: number;
  totalViewsGained: number;
  byChannel: Record<string, number>;
  channelSnapshots?: Record<
    string,
    {
      uploadsCount: number;
      subscriberCount: number | null;
      totalViews: number | null;
      subsGained: number;
      viewsGained: number;
    }
  >;
}

interface DashboardData {
  kpis: {
    totalChannels: number;
    totalSubscribers: number;
    totalViews: number;
    totalTrackedVideos: number;
    totalTodayUploads: number;
    totalYesterdayUploads?: number;
    totalSubsGainedToday?: number;
    totalViewsGainedToday?: number;
    totalDailyTarget: number;
    remainingUploads: number;
    progressPercent: number;
    lastSyncedAt: string | null;
  };
  channels: ChannelSummary[];
  bestUploadHours?: Array<{ hour: number; label: string; uploads: number; avgViews: number }>;
  weeklyChart: Array<{ date: string; day: string; uploads: number; views: number }>;
  dailyMatrix?: DailyMatrixRow[];
  recentVideos: VideoItem[];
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

  // Dynamic Filter States
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedChannelId, setSelectedChannelId] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<'ALL' | 'TODAY' | 'YESTERDAY' | '7D' | 'CUSTOM'>('ALL');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'SHORTS' | 'LONG'>('ALL');
  const [customDate, setCustomDate] = useState<string>(() => getLocalDateString(new Date(), 'Asia/Kolkata'));
  const [sortBy, setSortBy] = useState<'NEWEST' | 'VIEWS' | 'LIKES' | 'SUBS' | 'OUTLIER' | 'VELOCITY'>('NEWEST');
  const [searchQuery, setSearchQuery] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const json = await apiGetDashboard();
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
      await apiTriggerSync();
      await loadDashboard();
    } finally {
      setIsSyncing(false);
    }
  }, [loadDashboard]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const minutes = data?.settings?.autoSyncIntervalMinutes || 180;
    const interval = setInterval(() => {
      handleSyncAll();
    }, minutes * 60 * 1000);
    return () => clearInterval(interval);
  }, [data?.settings?.autoSyncIntervalMinutes, handleSyncAll]);

  const todayStr = useMemo(() => getLocalDateString(new Date(), 'Asia/Kolkata'), []);
  const yesterdayStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return getLocalDateString(d, 'Asia/Kolkata');
  }, []);
  const sevenDaysAgoStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return getLocalDateString(d, 'Asia/Kolkata');
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    (data?.channels || []).forEach((c) => {
      if (c.nicheTag) set.add(c.nicheTag);
    });
    return Array.from(set);
  }, [data?.channels]);

  // Active channel-filtered + category-filtered + date-filtered KPIs
  const scopedStats = useMemo(() => {
    const channels = data?.channels || [];
    const categoryChannels =
      selectedCategory === 'ALL'
        ? channels
        : channels.filter((c) => c.nicheTag === selectedCategory);
    const activeChannels =
      selectedChannelId === 'ALL'
        ? categoryChannels
        : categoryChannels.filter((c) => c.id === selectedChannelId);

    const targetDate =
      dateFilter === 'TODAY'
        ? todayStr
        : dateFilter === 'YESTERDAY'
        ? yesterdayStr
        : dateFilter === 'CUSTOM'
        ? customDate
        : null;

    const matrixRow = targetDate
      ? (data?.dailyMatrix || []).find((r) => r.date === targetDate)
      : null;

    let subs: number | null = activeChannels.reduce((s, c) => s + (c.subscriberCount || 0), 0);
    let views: number | null = activeChannels.reduce((s, c) => s + (c.totalViews || 0), 0);
    let subsGained = activeChannels.reduce((s, c) => s + (c.subsGainedToday || 0), 0);
    let viewsGained = activeChannels.reduce((s, c) => s + (c.viewsGainedToday || 0), 0);
    let hasSnapshotForDate = true;

    if (targetDate && targetDate !== todayStr) {
      if (matrixRow?.channelSnapshots) {
        const snaps = activeChannels.map((c) => matrixRow.channelSnapshots?.[c.id]);
        const anySubs = snaps.some((s) => s?.subscriberCount !== null && s?.subscriberCount !== undefined);
        const anyViews = snaps.some((s) => s?.totalViews !== null && s?.totalViews !== undefined);
        subs = anySubs ? snaps.reduce((acc, s) => acc + (s?.subscriberCount || 0), 0) : null;
        views = anyViews ? snaps.reduce((acc, s) => acc + (s?.totalViews || 0), 0) : null;
        subsGained = snaps.reduce((acc, s) => acc + (s?.subsGained || 0), 0);
        viewsGained = snaps.reduce((acc, s) => acc + (s?.viewsGained || 0), 0);
        hasSnapshotForDate = anySubs || anyViews;
      } else {
        subs = null;
        views = null;
        subsGained = 0;
        viewsGained = 0;
        hasSnapshotForDate = false;
      }
    }

    const todayUploads = activeChannels.reduce((s, c) => s + (c.todayUploads || 0), 0);
    const yesterdayUploads = activeChannels.reduce((s, c) => s + (c.yesterdayUploads || 0), 0);
    const dailyTarget = activeChannels.reduce((s, c) => s + (c.dailyUploadTarget || 1), 0);

    return {
      channels: activeChannels,
      channelCount: activeChannels.length,
      targetDate,
      hasSnapshotForDate,
      subs,
      views,
      todayUploads,
      yesterdayUploads,
      dailyTarget,
      remaining: Math.max(0, dailyTarget - todayUploads),
      progressPercent:
        dailyTarget > 0 ? Math.min(100, Math.round((todayUploads / dailyTarget) * 100)) : 100,
      subsGained,
      viewsGained,
    };
  }, [data?.channels, data?.dailyMatrix, selectedCategory, selectedChannelId, dateFilter, customDate, todayStr, yesterdayStr]);

  // Filtered & sorted videos
  const filteredVideos = useMemo(() => {
    let list = [...(data?.recentVideos || [])];

    if (selectedCategory !== 'ALL') {
      const allowedIds = new Set(
        (data?.channels || [])
          .filter((c) => c.nicheTag === selectedCategory)
          .map((c) => c.id)
      );
      list = list.filter((v) => allowedIds.has(v.channel.id));
    }

    if (selectedChannelId !== 'ALL') {
      list = list.filter((v) => v.channel.id === selectedChannelId);
    }
    if (dateFilter === 'TODAY') {
      list = list.filter((v) => v.uploadDateLocal === todayStr);
    } else if (dateFilter === 'YESTERDAY') {
      list = list.filter((v) => v.uploadDateLocal === yesterdayStr);
    } else if (dateFilter === '7D') {
      list = list.filter((v) => v.uploadDateLocal >= sevenDaysAgoStr);
    } else if (dateFilter === 'CUSTOM' && customDate) {
      list = list.filter((v) => v.uploadDateLocal === customDate);
    }

    if (formatFilter === 'SHORTS') {
      list = list.filter((v) => Boolean(v.isShort));
    } else if (formatFilter === 'LONG') {
      list = list.filter((v) => !v.isShort);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.channel.title.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      if (sortBy === 'VIEWS') return (b.viewCount || 0) - (a.viewCount || 0);
      if (sortBy === 'LIKES') return (b.likeCount || 0) - (a.likeCount || 0);
      if (sortBy === 'OUTLIER') return (b.outlierScore || 0) - (a.outlierScore || 0);
      if (sortBy === 'VELOCITY') return (b.viewsVelocity3h || 0) - (a.viewsVelocity3h || 0);
      if (sortBy === 'SUBS') {
        return (b.channel.subscriberCount || 0) - (a.channel.subscriberCount || 0);
      }
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

    return list;
  }, [
    data?.recentVideos,
    selectedChannelId,
    dateFilter,
    formatFilter,
    customDate,
    searchQuery,
    sortBy,
    todayStr,
    yesterdayStr,
    sevenDaysAgoStr,
    selectedCategory,
    data?.channels,
  ]);

  // Dynamic 7-day chart based on selected channel
  const chartData = useMemo(() => {
    const videos = data?.recentVideos || [];
    const scopedVideos =
      selectedChannelId === 'ALL'
        ? videos
        : videos.filter((v) => v.channel.id === selectedChannelId);

    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(getLocalDateString(d, 'Asia/Kolkata'));
    }

    return days.map((date) => {
      const dayVids = scopedVideos.filter((v) => v.uploadDateLocal === date);
      const label = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      return {
        date,
        day: label.toUpperCase(),
        uploads: dayVids.length,
        views: dayVids.reduce((acc, v) => acc + (v.viewCount || 0), 0),
      };
    });
  }, [data?.recentVideos, selectedChannelId]);

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (scopedStats.progressPercent / 100) * ringCircumference;

  return (
    <MissionShell
      unreadAlerts={data?.unreadAlertsCount ?? 0}
      activeChannelsCount={data?.kpis?.totalChannels ?? 0}
      onSyncAll={handleSyncAll}
      isSyncing={isSyncing}
    >
      <div className="space-y-6">
        {/* HEADER */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-[11px] bg-primary-container/10 text-primary-container px-2.5 py-0.5 rounded border border-primary-container/30">
                AUTO-SYNC 3H ACTIVE
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                CLOUD HISTORY + NO-API TRACKING
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold text-on-surface mt-1">
              Command Dashboard
            </h1>
          </div>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-4 py-2.5 rounded-xl font-mono text-xs font-semibold hover:brightness-110 transition-all shadow-lg shadow-primary-container/20 self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Channel</span>
          </button>
        </div>

        {/* DYNAMIC FILTER BAR */}
        <GlassCard className="p-4">
          <div className="flex items-center gap-2 mb-3 font-mono text-xs text-primary-container">
            <Filter className="w-3.5 h-3.5" />
            <span>DYNAMIC TELEMETRY FILTERS</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {/* Category Selector */}
            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                CATEGORY
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setSelectedChannelId('ALL');
                }}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
              >
                <option value="ALL">All Categories ({categories.length})</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Channel Selector */}
            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                CHANNEL
              </label>
              <select
                value={selectedChannelId}
                onChange={(e) => setSelectedChannelId(e.target.value)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
              >
                <option value="ALL">All Channels ({scopedStats.channels.length})</option>
                {(selectedCategory === 'ALL'
                  ? data?.channels || []
                  : (data?.channels || []).filter((c) => c.nicheTag === selectedCategory)
                ).map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.title} ({ch.todayUploads}/{ch.dailyUploadTarget})
                  </option>
                ))}
              </select>
            </div>

            {/* Date Filter */}
            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                UPLOAD DATE
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
              >
                <option value="ALL">All Tracked Dates</option>
                <option value="TODAY">Today ({todayStr})</option>
                <option value="YESTERDAY">Yesterday ({yesterdayStr})</option>
                <option value="7D">Last 7 Days</option>
                <option value="CUSTOM">Custom Date...</option>
              </select>
            </div>

            {/* Custom Date or Sort */}
            {dateFilter === 'CUSTOM' ? (
              <div>
                <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                  PICK DATE
                </label>
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                  SORT VIDEOS BY
                </label>
                <div className="relative">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                    className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
                  >
                    <option value="NEWEST">Newest Upload Time</option>
                    <option value="VIEWS">Most Views</option>
                    <option value="LIKES">Most Likes</option>
                    <option value="OUTLIER">Viral Outliers (x Avg)</option>
                    <option value="VELOCITY">3h Views Velocity</option>
                    <option value="SUBS">Channel Subscribers</option>
                  </select>
                </div>
              </div>
            )}

            {/* Sort By when custom date is active */}
            {dateFilter === 'CUSTOM' && (
              <div>
                <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                  SORT BY
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
                >
                  <option value="NEWEST">Newest Upload Time</option>
                  <option value="VIEWS">Most Views</option>
                  <option value="LIKES">Most Likes</option>
                  <option value="SUBS">Channel Subscribers</option>
                </select>
              </div>
            )}

            {/* Format Filter + Search */}
            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                FORMAT
              </label>
              <select
                value={formatFilter}
                onChange={(e) => setFormatFilter(e.target.value as typeof formatFilter)}
                className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl px-3 py-2 text-xs font-mono text-on-surface outline-none"
              >
                <option value="ALL">Shorts + Long</option>
                <option value="SHORTS">Shorts Only</option>
                <option value="LONG">Long-Form Only</option>
              </select>
            </div>

            <div className={dateFilter === 'CUSTOM' ? '' : ''}>
              <label className="block font-mono text-[10px] text-on-surface-variant mb-1">
                SEARCH TITLE / CHANNEL
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search videos..."
                  className="w-full bg-surface-container-lowest border border-outline-variant focus:border-primary-container rounded-xl pl-8 pr-3 py-2 text-xs text-on-surface outline-none"
                />
              </div>
            </div>
          </div>
        </GlassCard>

        {error && (
          <div className="p-4 rounded-xl bg-error-container/40 border border-error/40 text-error font-mono text-xs">
            {error}
          </div>
        )}

        {/* TOP KPI BENTO ROW (DYNAMICALLY SCOPED) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  {selectedChannelId === 'ALL' ? 'Total Channels' : 'Selected Node'}
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading
                    ? '—'
                    : selectedChannelId === 'ALL'
                    ? scopedStats.channelCount
                    : scopedStats.channels[0]?.title || '—'}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Tv className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-tertiary-fixed-dim">
              {selectedChannelId === 'ALL' ? 'Active tracked nodes' : scopedStats.channels[0]?.handle || ''}
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Subscribers {scopedStats.targetDate ? `(${scopedStats.targetDate})` : ''}
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : scopedStats.hasSnapshotForDate ? formatCompactNumber(scopedStats.subs) : 'No Data'}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-tertiary-fixed-dim">
              {scopedStats.hasSnapshotForDate
                ? `${scopedStats.subsGained >= 0 ? `+${scopedStats.subsGained}` : scopedStats.subsGained} on this date`
                : 'Tracking started 2026-12-26'}
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Total Views {scopedStats.targetDate ? `(${scopedStats.targetDate})` : ''}
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : scopedStats.hasSnapshotForDate ? formatCompactNumber(scopedStats.views) : 'No Data'}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Eye className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-tertiary-fixed-dim">
              {scopedStats.hasSnapshotForDate
                ? `+${formatCompactNumber(scopedStats.viewsGained)} on this date`
                : 'No cloud snapshot for older date'}
            </div>
          </GlassCard>

          <GlassCard glow>
            <div className="flex justify-between items-start">
              <div>
                <div className="font-mono text-[11px] text-on-surface-variant uppercase tracking-wider">
                  Today vs Yesterday
                </div>
                <div className="font-display text-3xl font-bold text-on-surface mt-1">
                  {loading ? '—' : `${scopedStats.todayUploads} / ${scopedStats.yesterdayUploads}`}
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-surface-container-high border border-outline-variant flex items-center justify-center text-primary-container">
                <Calendar className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-3 font-mono text-xs text-on-surface-variant">
              Today: {scopedStats.todayUploads} • Yesterday: {scopedStats.yesterdayUploads}
            </div>
          </GlassCard>
        </div>

        {/* USA TARGET UPLOAD SLOTS (5 DAILY WINDOWS) */}
        <GlassCard>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-on-surface">
                USA Target Upload Schedule (5 Daily Slots)
              </h2>
              <p className="text-xs text-on-surface-variant">
                Upload Window: 02:00 AM – 07:00 AM IST (USA Peak Evening: 03:30 PM – 08:30 PM EST)
              </p>
            </div>
            <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-primary-container/10 text-primary-container border border-primary-container/30 self-start sm:self-auto">
              TARGET: 5 VIDEOS / CHANNEL / DAY
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {USA_UPLOAD_SLOTS.map((slot) => {
              const cd = getSlotCountdownLabel(slot.istTime24);
              return (
                <div
                  key={slot.slot}
                  className={`p-3.5 rounded-xl border transition-all ${
                    cd.isNext
                      ? 'bg-primary-container/10 border-primary-container/60'
                      : 'bg-surface-container-low border-outline-variant/70'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] mb-1">
                    <span className="text-primary-container font-bold">SLOT #{slot.slot}</span>
                    <span className="text-on-surface-variant">{cd.label}</span>
                  </div>
                  <div className="font-display text-base font-bold text-on-surface">
                    {slot.istLabel}
                  </div>
                  <div className="font-mono text-xs text-tertiary-fixed-dim mt-0.5">
                    USA: {slot.estLabel}
                  </div>
                  <div className="text-[11px] text-on-surface-variant mt-1.5 leading-snug">
                    {slot.note}
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* MIDDLE ROW: DAILY UPLOAD TARGET + CHANNEL TIMERS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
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
                  <circle cx="50" cy="50" r={ringRadius} fill="none" stroke="#242a3a" strokeWidth="9" />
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
                    {scopedStats.progressPercent}%
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-variant">
                    {scopedStats.todayUploads}/{scopedStats.dailyTarget}
                  </span>
                </div>
              </div>

              <div className="space-y-2 font-mono text-xs">
                <div className="flex items-center gap-2 text-tertiary-fixed-dim">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Completed: {scopedStats.todayUploads}</span>
                </div>
                <div className="flex items-center gap-2 text-on-surface-variant">
                  <AlertTriangle className="w-4 h-4 text-amber-300" />
                  <span>Remaining: {scopedStats.remaining}</span>
                </div>
                <div className="text-[11px] text-on-surface-variant pt-1">
                  Last Sync:{' '}
                  {data?.kpis?.lastSyncedAt
                    ? `${formatLocalTime(data.kpis.lastSyncedAt, 'Asia/Kolkata')} IST`
                    : 'Not synced'}
                </div>
              </div>
            </div>

            <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden mt-3">
              <div
                className="h-full bg-primary-container transition-all duration-500"
                style={{ width: `${scopedStats.progressPercent}%` }}
              />
            </div>
          </GlassCard>

          <GlassCard className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  Channel Upload Control & Timers
                </h2>
                <p className="text-xs text-on-surface-variant">
                  USA window: 02:00 AM – 07:00 AM IST • Click any channel to filter or open its Control Room
                </p>
              </div>
              <Link href="/targets" className="font-mono text-xs text-primary-container hover:underline">
                Configure Targets →
              </Link>
            </div>

            <div className="space-y-3">
              {scopedStats.channels.map((ch) => {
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
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/channels/view?id=${ch.id}`}
                            className="font-display font-semibold text-sm text-on-surface hover:text-primary-container truncate"
                          >
                            {ch.title}
                          </Link>
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                            <Flame className="w-3 h-3" /> {ch.streakDays ?? 0}d
                          </span>
                        </div>
                        <div className="font-mono text-[11px] text-on-surface-variant">
                          {formatCompactNumber(ch.subscriberCount)} subs • Today{' '}
                          {ch.todayUploads}/{ch.dailyUploadTarget} • Yesterday {ch.yesterdayUploads ?? 0}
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
          </GlassCard>
        </div>

        {/* WEEKLY CHART + DAILY MATRIX */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <GlassCard className="lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  7-Day Upload Velocity
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Daily uploads for {selectedChannelId === 'ALL' ? 'all channels' : scopedStats.channels[0]?.title}
                </p>
              </div>
              <Activity className="w-5 h-5 text-primary-container" />
            </div>

            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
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

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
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

        {/* DAILY UPLOAD & GROWTH MATRIX */}
        {data?.dailyMatrix && data.dailyMatrix.length > 0 && (
          <GlassCard>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  Daily Upload & Growth History (Cloud Matrix)
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Date-wise uploads per channel + daily subscriber & view gains
                </p>
              </div>
              <Calendar className="w-5 h-5 text-primary-container" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline-variant font-mono text-[11px] text-on-surface-variant uppercase">
                    <th className="py-2.5 px-3">Date</th>
                    {scopedStats.channels.map((ch) => (
                      <th key={ch.id} className="py-2.5 px-3">
                        {ch.title}
                      </th>
                    ))}
                    <th className="py-2.5 px-3">Total Uploads</th>
                    <th className="py-2.5 px-3">Subs Gained</th>
                    <th className="py-2.5 px-3">Views Gained</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40 font-mono text-xs">
                  {data.dailyMatrix.slice(0, 10).map((row) => {
                    const scopedTotal = scopedStats.channels.reduce(
                      (s, c) => s + (row.byChannel[c.id] || 0),
                      0
                    );
                    return (
                      <tr key={row.date} className="hover:bg-surface-container-low/60">
                        <td className="py-2 px-3 text-on-surface">
                          {row.date}{' '}
                          {row.date === todayStr && (
                            <span className="ml-1 text-[10px] text-primary-container">(TODAY)</span>
                          )}
                          {row.date === yesterdayStr && (
                            <span className="ml-1 text-[10px] text-on-surface-variant">(YEST)</span>
                          )}
                        </td>
                        {scopedStats.channels.map((ch) => (
                          <td key={ch.id} className="py-2 px-3 text-on-surface">
                            {row.byChannel[ch.id] || 0} / {ch.dailyUploadTarget}
                          </td>
                        ))}
                        <td className="py-2 px-3 text-primary-container font-semibold">
                          {scopedTotal}
                        </td>
                        <td className="py-2 px-3 text-tertiary-fixed-dim">
                          {row.totalSubsGained >= 0 ? `+${row.totalSubsGained}` : row.totalSubsGained}
                        </td>
                        <td className="py-2 px-3 text-on-surface">
                          +{formatCompactNumber(row.totalViewsGained)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </GlassCard>
        )}

        {/* BEST UPLOAD HOURS + 14-DAY CONSISTENCY HEATMAP */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  Best Upload Time Analysis
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Top IST upload hours ranked by average views
                </p>
              </div>
              <Clock className="w-5 h-5 text-primary-container" />
            </div>

            {!data?.bestUploadHours?.length ? (
              <p className="text-xs text-on-surface-variant py-4">Not enough video history yet.</p>
            ) : (
              <div className="space-y-2">
                {data.bestUploadHours.slice(0, 5).map((slot, idx) => {
                  const dual = formatIstAndEstHour(slot.hour);
                  return (
                    <div
                      key={slot.hour}
                      className={`flex items-center justify-between p-2.5 rounded-xl border font-mono text-xs ${
                        idx === 0
                          ? 'bg-primary-container/10 border-primary-container/50'
                          : 'bg-surface-container-low border-outline-variant/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-primary-container font-bold">#{idx + 1}</span>
                        <div>
                          <span className="text-on-surface font-semibold">{dual.ist}</span>
                          <span className="text-tertiary-fixed-dim ml-2 text-[11px]">
                            (USA: {dual.est})
                          </span>
                        </div>
                        <span className="text-[11px] text-on-surface-variant">
                          • {slot.uploads} vids
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        {idx === 0 && (
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary-container text-on-primary-container font-bold">
                            BEST
                          </span>
                        )}
                        <span className="text-tertiary-fixed-dim font-semibold">
                          Avg {formatCompactNumber(slot.avgViews)} views
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          <GlassCard>
            <div className="flex items-center justify-between mb-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-on-surface">
                  14-Day Consistency Heatmap
                </h2>
                <p className="text-xs text-on-surface-variant">
                  Green = Daily target met • Amber = Partial • Dark = 0 uploads
                </p>
              </div>
              <Flame className="w-5 h-5 text-amber-300" />
            </div>

            <div className="grid grid-cols-7 gap-2 pt-1">
              {[...(data?.dailyMatrix || [])]
                .slice(0, 14)
                .reverse()
                .map((row) => {
                  const scopedTotal = scopedStats.channels.reduce(
                    (s, c) => s + (row.byChannel[c.id] || 0),
                    0
                  );
                  const ratio = scopedStats.dailyTarget > 0 ? scopedTotal / scopedStats.dailyTarget : 0;
                  const cellClass =
                    ratio >= 1
                      ? 'bg-tertiary-fixed-dim/25 border-tertiary-fixed-dim/60 text-tertiary-fixed-dim'
                      : scopedTotal > 0
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-surface-container-low border-outline-variant/50 text-on-surface-variant';
                  return (
                    <div
                      key={row.date}
                      title={`${row.date}: ${scopedTotal}/${scopedStats.dailyTarget} uploads`}
                      className={`p-2 rounded-xl border text-center font-mono ${cellClass}`}
                    >
                      <div className="text-[9px] opacity-80">{row.date.slice(5)}</div>
                      <div className="text-xs font-bold mt-0.5">{scopedTotal}</div>
                    </div>
                  );
                })}
            </div>
          </GlassCard>
        </div>

        {/* FILTERED VIDEOS TABLE */}
        <GlassCard>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ArrowUpDown className="w-4 h-4 text-primary-container" />
              <h2 className="font-display text-lg font-semibold text-on-surface">
                Tracked Videos ({filteredVideos.length})
              </h2>
            </div>
            <span className="font-mono text-xs text-on-surface-variant">
              Sorted by {sortBy}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant font-mono text-[11px] text-on-surface-variant uppercase">
                  <th className="py-2.5 px-3">Video</th>
                  <th className="py-2.5 px-3">Channel</th>
                  <th className="py-2.5 px-3">Upload Date & Time (IST / USA EST)</th>
                  <th className="py-2.5 px-3">Views</th>
                  <th className="py-2.5 px-3">Likes</th>
                  <th className="py-2.5 px-3 text-right">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40 text-sm">
                {filteredVideos.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-xs font-mono text-on-surface-variant">
                      No videos match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredVideos.map((v) => (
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
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-on-surface line-clamp-1">
                                {v.title}
                              </span>
                              <span
                                className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${
                                  v.isShort
                                    ? 'bg-primary-container/10 text-primary-container border-primary-container/30'
                                    : 'bg-secondary-container/20 text-secondary border-secondary/30'
                                }`}
                              >
                                {v.isShort ? 'SHORT' : 'LONG'}
                              </span>
                              <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-surface-container-highest text-on-surface border border-outline-variant">
                                {v.channel.title}
                              </span>
                              {v.isOutlier && (
                                <span className="inline-flex items-center gap-0.5 font-mono text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40">
                                  <Flame className="w-2.5 h-2.5" /> {v.outlierScore}x OUTLIER
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-primary">
                        {v.channel.title}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-on-surface-variant">
                        <div>{v.uploadDateLocal} • {formatLocalTime(v.publishedAt, 'Asia/Kolkata')} IST</div>
                        <div className="text-[10px] opacity-80">USA: {formatLocalTime(v.publishedAt, 'America/New_York')} EST</div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-on-surface">
                        <div>{formatCompactNumber(v.viewCount)}</div>
                        {(v.viewsVelocity3h ?? 0) > 0 && (
                          <div className="inline-flex items-center gap-0.5 text-[10px] text-tertiary-fixed-dim">
                            <TrendingUp className="w-2.5 h-2.5" /> +{formatCompactNumber(v.viewsVelocity3h)} (3h)
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-tertiary-fixed-dim">
                        <span className="inline-flex items-center gap-1">
                          <ThumbsUp className="w-3 h-3" />
                          {formatCompactNumber(v.likeCount ?? 0)}
                        </span>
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
                  ))
                )}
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
