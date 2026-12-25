'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Save } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { CountdownBadge } from '@/components/CountdownBadge';

interface TargetChannel {
  id: string;
  title: string;
  dailyUploadTarget: number;
  targetUploadTime: string;
  timezone: string;
  todayUploads: number;
}

export default function UploadTargetsPage() {
  const [channels, setChannels] = useState<TargetChannel[]>([]);
  const [edits, setEdits] = useState<Record<string, { target: number; time: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/channels', { cache: 'no-store' });
    const data = await res.json();
    const list: TargetChannel[] = data.channels || [];
    setChannels(list);
    const initial: Record<string, { target: number; time: string }> = {};
    list.forEach((c) => {
      initial[c.id] = { target: c.dailyUploadTarget, time: c.targetUploadTime };
    });
    setEdits(initial);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (id: string) => {
    const edit = edits[id];
    if (!edit) return;
    setSavingId(id);
    await fetch(`/api/channels/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dailyUploadTarget: edit.target,
        targetUploadTime: edit.time,
      }),
    });
    await load();
    setSavingId(null);
  };

  return (
    <MissionShell activeChannelsCount={channels.length}>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-on-surface">
            Upload Targets & Countdown Timers
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Set each channel&apos;s daily upload quota and target upload time. Live timers alert you before deadlines.
          </p>
        </div>

        <GlassCard>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant font-mono text-[11px] text-on-surface-variant uppercase">
                  <th className="py-3 px-3">Channel</th>
                  <th className="py-3 px-3">Today</th>
                  <th className="py-3 px-3">Daily Target</th>
                  <th className="py-3 px-3">Target Time</th>
                  <th className="py-3 px-3">Live Countdown</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/40 text-sm">
                {channels.map((ch) => {
                  const e = edits[ch.id] || {
                    target: ch.dailyUploadTarget,
                    time: ch.targetUploadTime,
                  };
                  return (
                    <tr key={ch.id} className="hover:bg-surface-container-low/50">
                      <td className="py-3 px-3 font-display font-semibold">
                        <Link href={`/channels/${ch.id}`} className="hover:text-primary-container">
                          {ch.title}
                        </Link>
                      </td>
                      <td className="py-3 px-3 font-mono text-xs">
                        {ch.todayUploads} / {ch.dailyUploadTarget}
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="number"
                          min={1}
                          max={50}
                          value={e.target}
                          onChange={(ev) =>
                            setEdits((prev) => ({
                              ...prev,
                              [ch.id]: { ...e, target: Number(ev.target.value) },
                            }))
                          }
                          className="w-20 bg-surface-container-lowest border border-outline-variant rounded-lg px-2.5 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <input
                          type="time"
                          value={e.time}
                          onChange={(ev) =>
                            setEdits((prev) => ({
                              ...prev,
                              [ch.id]: { ...e, time: ev.target.value },
                            }))
                          }
                          className="bg-surface-container-lowest border border-outline-variant rounded-lg px-2.5 py-1 font-mono text-xs"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <CountdownBadge
                          targetUploadTime={ch.targetUploadTime}
                          todayUploads={ch.todayUploads}
                          dailyUploadTarget={ch.dailyUploadTarget}
                          timezone={ch.timezone}
                        />
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleSave(ch.id)}
                          disabled={savingId === ch.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-container text-on-primary-container font-mono text-xs font-semibold hover:brightness-110"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingId === ch.id ? 'Saving...' : 'Save'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </GlassCard>
      </div>
    </MissionShell>
  );
}
