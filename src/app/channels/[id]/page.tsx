'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ExternalLink, Save, RefreshCw } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { CountdownBadge } from '@/components/CountdownBadge';
import { formatCompactNumber, formatLocalTime } from '@/lib/utils';

interface ChannelDetail {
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
  videos: Array<{
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    publishedAt: string;
    uploadDateLocal: string;
    viewCount: number;
  }>;
  dailySnapshots: Array<{
    id: string;
    date: string;
    uploadsCount: number;
    targetCount: number;
  }>;
}

export default function ChannelControlRoomPage() {
  const params = useParams<{ id: string }>();
  const [channel, setChannel] = useState<ChannelDetail | null>(null);
  const [target, setTarget] = useState(1);
  const [targetTime, setTargetTime] = useState('18:00');
  const [nicheTag, setNicheTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadChannel = useCallback(async () => {
    if (!params?.id) return;
    const res = await fetch(`/api/channels/${params.id}`, { cache: 'no-store' });
    const data = await res.json();
    if (data.channel) {
      setChannel(data.channel);
      setTarget(data.channel.dailyUploadTarget);
      setTargetTime(data.channel.targetUploadTime);
      setNicheTag(data.channel.nicheTag);
    }
  }, [params?.id]);

  useEffect(() => {
    loadChannel();
  }, [loadChannel]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!channel) return;
    setSaving(true);
    setMsg(null);
    const res = await fetch(`/api/channels/${channel.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dailyUploadTarget: target,
        targetUploadTime: targetTime,
        nicheTag,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setMsg('Channel target settings saved.');
      await loadChannel();
    }
  };

  const handleSync = async () => {
    if (!channel) return;
    setSyncing(true);
    await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelId: channel.id }),
    });
    await loadChannel();
    setSyncing(false);
  };

  return (
    <MissionShell onSyncAll={handleSync} isSyncing={syncing}>
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href="/channels"
            className="inline-flex items-center gap-2 font-mono text-xs text-primary-container hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Back to My Channels
          </Link>
          {channel && (
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high border border-outline-variant text-xs font-mono"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>Sync Channel</span>
            </button>
          )}
        </div>

        {!channel ? (
          <GlassCard className="py-12 text-center font-mono text-sm text-on-surface-variant">
            Loading Control Room...
          </GlassCard>
        ) : (
          <>
            <GlassCard className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <img
                  src={
                    channel.avatarUrl ||
                    `https://ui-avatars.com/api/?name=${encodeURIComponent(channel.title)}&background=080e1d&color=00f3ff`
                  }
                  alt={channel.title}
                  className="w-16 h-16 rounded-2xl object-cover border border-primary-container/40"
                />
                <div>
                  <div className="font-mono text-xs text-primary-container">
                    {channel.handle || channel.youtubeChannelId}
                  </div>
                  <h1 className="font-display text-2xl font-bold text-on-surface">
                    {channel.title}
                  </h1>
                  <div className="font-mono text-xs text-on-surface-variant mt-1">
                    {formatCompactNumber(channel.subscriberCount)} Subscribers •{' '}
                    {formatCompactNumber(channel.totalViews)} Views • Today:{' '}
                    {channel.todayUploads}/{channel.dailyUploadTarget}
                  </div>
                </div>
              </div>

              <CountdownBadge
                targetUploadTime={channel.targetUploadTime}
                todayUploads={channel.todayUploads}
                dailyUploadTarget={channel.dailyUploadTarget}
                timezone={channel.timezone}
              />
            </GlassCard>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Target Settings Form */}
              <GlassCard>
                <h2 className="font-display text-lg font-semibold mb-4">
                  Upload Target & Timer Config
                </h2>
                <form onSubmit={handleSave} className="space-y-4">
                  <div>
                    <label className="block font-mono text-xs text-on-surface-variant mb-1">
                      Niche Label
                    </label>
                    <input
                      type="text"
                      value={nicheTag}
                      onChange={(e) => setNicheTag(e.target.value)}
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs text-on-surface-variant mb-1">
                      Daily Upload Target
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={target}
                      onChange={(e) => setTarget(Number(e.target.value))}
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-xs text-on-surface-variant mb-1">
                      Target Upload Time (24h)
                    </label>
                    <input
                      type="time"
                      value={targetTime}
                      onChange={(e) => setTargetTime(e.target.value)}
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl px-3 py-2 text-sm"
                    />
                  </div>
                  {msg && (
                    <div className="font-mono text-xs text-tertiary-fixed-dim">{msg}</div>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full inline-flex items-center justify-center gap-2 bg-primary-container text-on-primary-container py-2.5 rounded-xl font-mono text-xs font-semibold"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
                  </button>
                </form>
              </GlassCard>

              {/* Daily History */}
              <GlassCard className="lg:col-span-2">
                <h2 className="font-display text-lg font-semibold mb-4">
                  Recent Uploads ({channel.videos.length})
                </h2>
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {channel.videos.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/60"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {v.thumbnailUrl && (
                          <img
                            src={v.thumbnailUrl}
                            alt={v.title}
                            className="w-16 h-9 rounded object-cover flex-shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-on-surface truncate">
                            {v.title}
                          </div>
                          <div className="font-mono text-[11px] text-on-surface-variant">
                            {v.uploadDateLocal} • {formatLocalTime(v.publishedAt, channel.timezone)} •{' '}
                            {formatCompactNumber(v.viewCount)} views
                          </div>
                        </div>
                      </div>
                      <a
                        href={v.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-surface-container-high text-primary-container hover:brightness-110 flex-shrink-0"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  ))}
                </div>
              </GlassCard>
            </div>
          </>
        )}
      </div>
    </MissionShell>
  );
}
