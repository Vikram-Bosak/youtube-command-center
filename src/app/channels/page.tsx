'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus, RefreshCw, Trash2, ExternalLink, Sliders } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { CountdownBadge } from '@/components/CountdownBadge';
import { AddChannelModal } from '@/components/AddChannelModal';
import { formatCompactNumber, formatLocalTime } from '@/lib/utils';
import { apiDeleteChannel, apiGetChannels, apiTriggerSync } from '@/lib/client-api';

interface ChannelItem {
  id: string;
  youtubeChannelId: string;
  handle: string | null;
  title: string;
  avatarUrl: string | null;
  nicheTag: string;
  subscriberCount: number | null;
  totalViews: number | null;
  videoCount: number;
  dailyUploadTarget: number;
  targetUploadTime: string;
  timezone: string;
  syncStatus: string;
  lastSyncedAt: string | null;
  todayUploads: number;
  latestVideo: {
    title: string;
    url: string;
    publishedAt: string;
  } | null;
}

export default function MyChannelsPage() {
  const [channels, setChannels] = useState<ChannelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const loadChannels = useCallback(async () => {
    try {
      const data = await apiGetChannels();
      setChannels(data.channels || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
  }, [loadChannels]);

  const handleSyncAll = async () => {
    setIsSyncing(true);
    try {
      await apiTriggerSync();
      await loadChannels();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncOne = async (channelId: string) => {
    setIsSyncing(true);
    try {
      await apiTriggerSync(channelId);
      await loadChannels();
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDelete = async (channelId: string, title: string) => {
    if (!confirm(`Remove "${title}" from tracking?`)) return;
    await apiDeleteChannel(channelId);
    await loadChannels();
  };

  const categories = Array.from(new Set(channels.map((c) => c.nicheTag).filter(Boolean)));
  const visibleChannels =
    selectedCategory === 'ALL'
      ? channels
      : channels.filter((c) => c.nicheTag === selectedCategory);

  return (
    <MissionShell
      activeChannelsCount={channels.length}
      onSyncAll={handleSyncAll}
      isSyncing={isSyncing}
    >
      <div className="space-y-6">
        <GlassCard className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-on-surface">
              Connected Channel Ecosystem
            </h1>
            <p className="text-sm text-on-surface-variant mt-1">
              Real-time RSS upload tracking, daily targets, and live countdowns for all your channels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-4 py-2.5 rounded-xl font-mono text-xs font-semibold hover:brightness-110 transition-all shadow-lg shadow-primary-container/20 self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Channel</span>
          </button>
        </GlassCard>

        {categories.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-xl font-mono text-xs border transition-all ${
                selectedCategory === 'ALL'
                  ? 'bg-primary-container text-on-primary-container border-primary-container font-semibold'
                  : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-primary-container/50'
              }`}
            >
              All Categories ({channels.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl font-mono text-xs border transition-all ${
                  selectedCategory === cat
                    ? 'bg-primary-container text-on-primary-container border-primary-container font-semibold'
                    : 'bg-surface-container-low text-on-surface-variant border-outline-variant hover:border-primary-container/50'
                }`}
              >
                {cat} ({channels.filter((c) => c.nicheTag === cat).length})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12 font-mono text-sm text-on-surface-variant">
            Loading channel nodes...
          </div>
        ) : channels.length === 0 ? (
          <GlassCard className="text-center py-12">
            <p className="text-on-surface-variant mb-4">
              No YouTube channels added yet. Click &ldquo;Add Channel&rdquo; to connect your first channel.
            </p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 bg-primary-container text-on-primary-container px-4 py-2 rounded-xl font-mono text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Add Channel
            </button>
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {visibleChannels.map((ch) => {
              const pct = Math.min(
                100,
                Math.round((ch.todayUploads / Math.max(1, ch.dailyUploadTarget)) * 100)
              );
              const remaining = Math.max(0, ch.dailyUploadTarget - ch.todayUploads);

              const categories = Array.from(new Set(channels.map((c) => c.nicheTag).filter(Boolean)));
  const visibleChannels =
    selectedCategory === 'ALL'
      ? channels
      : channels.filter((c) => c.nicheTag === selectedCategory);

  return (
                <GlassCard key={ch.id} glow className="space-y-4">
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={
                          ch.avatarUrl ||
                          `https://ui-avatars.com/api/?name=${encodeURIComponent(ch.title)}&background=080e1d&color=00f3ff`
                        }
                        alt={ch.title}
                        className="w-12 h-12 rounded-xl object-cover border border-primary-container/30 flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-secondary-container/30 text-secondary border border-secondary/30">
                            {ch.nicheTag}
                          </span>
                          <span
                            className={`font-mono text-[10px] flex items-center gap-1 ${
                              ch.syncStatus === 'LIVE_SYNC'
                                ? 'text-tertiary-fixed-dim'
                                : ch.syncStatus === 'ERROR'
                                ? 'text-error'
                                : 'text-amber-300'
                            }`}
                          >
                            ● {ch.syncStatus}
                          </span>
                        </div>
                        <Link
                          href={`/channels/view?id=${ch.id}`}
                          className="font-display text-xl font-bold text-on-surface hover:text-primary-container truncate block mt-0.5"
                        >
                          {ch.title}
                        </Link>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSyncOne(ch.id)}
                        title="Sync this channel"
                        className="p-2 rounded-lg bg-surface-container-high border border-outline-variant hover:border-primary-container text-on-surface"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/channels/view?id=${ch.id}`}
                        title="Channel Control Room"
                        className="p-2 rounded-lg bg-surface-container-high border border-outline-variant hover:border-primary-container text-on-surface"
                      >
                        <Sliders className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(ch.id, ch.title)}
                        title="Remove channel"
                        className="p-2 rounded-lg bg-surface-container-high border border-outline-variant hover:border-error text-error"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Metrics */}
                  <div className="grid grid-cols-3 gap-3 bg-surface-container-low/80 border border-outline-variant/60 rounded-xl p-3.5">
                    <div>
                      <div className="font-mono text-[10px] text-on-surface-variant">SUBSCRIBERS</div>
                      <div className="font-display text-lg font-bold text-on-surface">
                        {formatCompactNumber(ch.subscriberCount)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-on-surface-variant">TOTAL VIEWS</div>
                      <div className="font-display text-lg font-bold text-on-surface">
                        {formatCompactNumber(ch.totalViews)}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] text-on-surface-variant">VIDEOS</div>
                      <div className="font-display text-lg font-bold text-on-surface">
                        {formatCompactNumber(ch.videoCount)}
                      </div>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-on-surface-variant">TODAY&apos;S UPLOAD TARGET PROGRESS</span>
                      <span className="text-on-surface font-semibold">
                        {ch.todayUploads} / {ch.dailyUploadTarget} UPLOADS
                      </span>
                    </div>
                    <div className="w-full h-2 bg-surface-container-highest rounded-full overflow-hidden">
                      <div
                        className="h-full bg-tertiary-fixed-dim rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[11px] text-on-surface-variant">
                      <span>Completed: {ch.todayUploads}</span>
                      <span>Remaining: {remaining}</span>
                    </div>
                  </div>

                  {/* Bottom boxes */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-surface-container-low border border-outline-variant/60 rounded-xl p-3 space-y-1.5">
                      <div className="font-mono text-[10px] text-on-surface-variant">
                        TARGET TIME ({ch.targetUploadTime})
                      </div>
                      <CountdownBadge
                        targetUploadTime={ch.targetUploadTime}
                        todayUploads={ch.todayUploads}
                        dailyUploadTarget={ch.dailyUploadTarget}
                        timezone={ch.timezone}
                      />
                    </div>

                    <div className="bg-surface-container-low border border-outline-variant/60 rounded-xl p-3 space-y-1">
                      <div className="font-mono text-[10px] text-on-surface-variant">
                        LATEST UPLOAD
                      </div>
                      {ch.latestVideo ? (
                        <a
                          href={ch.latestVideo.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-primary-container hover:underline flex items-center gap-1 line-clamp-1"
                        >
                          <span className="truncate">{ch.latestVideo.title}</span>
                          <ExternalLink className="w-3 h-3 flex-shrink-0" />
                        </a>
                      ) : (
                        <span className="text-xs text-on-surface-variant">No videos synced yet</span>
                      )}
                      {ch.latestVideo && (
                        <div className="font-mono text-[10px] text-on-surface-variant">
                          {formatLocalTime(ch.latestVideo.publishedAt, ch.timezone)}
                        </div>
                      )}
                    </div>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )}
      </div>

      <AddChannelModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={loadChannels}
      />
    </MissionShell>
  );
}
