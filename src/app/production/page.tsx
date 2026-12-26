'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Circle, ListChecks, RotateCcw } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { apiGetChannels } from '@/lib/client-api';
import { getLocalDateString } from '@/lib/utils';

type Stage = 'IDEA' | 'SCRIPT' | 'EDITING' | 'READY' | 'UPLOADED';

interface SlotItem {
  slot: number;
  title: string;
  stage: Stage;
}

interface ChannelBasic {
  id: string;
  title: string;
  dailyUploadTarget: number;
  todayUploads: number;
}

const STAGES: Stage[] = ['IDEA', 'SCRIPT', 'EDITING', 'READY', 'UPLOADED'];
const STAGE_COLORS: Record<Stage, string> = {
  IDEA: 'bg-surface-container-highest text-on-surface-variant border-outline-variant',
  SCRIPT: 'bg-secondary-container/30 text-secondary border-secondary/40',
  EDITING: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  READY: 'bg-primary-container/15 text-primary-container border-primary-container/40',
  UPLOADED: 'bg-tertiary-fixed-dim/20 text-tertiary-fixed-dim border-tertiary-fixed-dim/40',
};

export default function ProductionChecklistPage() {
  const [channels, setChannels] = useState<ChannelBasic[]>([]);
  const [slotsByChannel, setSlotsByChannel] = useState<Record<string, SlotItem[]>>({});
  const todayStr = getLocalDateString(new Date(), 'Asia/Kolkata');

  const load = useCallback(async () => {
    const data = await apiGetChannels();
    const list: ChannelBasic[] = data.channels || [];
    setChannels(list);

    const nextSlots: Record<string, SlotItem[]> = {};
    for (const ch of list) {
      const key = `ycc_prod_${ch.id}_${todayStr}`;
      let saved: SlotItem[] | null = null;
      try {
        const raw = window.localStorage.getItem(key);
        if (raw) saved = JSON.parse(raw);
      } catch {
        saved = null;
      }
      if (!saved || saved.length !== ch.dailyUploadTarget) {
        saved = Array.from({ length: ch.dailyUploadTarget }, (_, idx) => ({
          slot: idx + 1,
          title: saved?.[idx]?.title || `Video #${idx + 1}`,
          stage:
            saved?.[idx]?.stage ||
            (idx < ch.todayUploads ? 'UPLOADED' : 'IDEA'),
        }));
      }
      nextSlots[ch.id] = saved;
    }
    setSlotsByChannel(nextSlots);
  }, [todayStr]);

  useEffect(() => {
    load();
  }, [load]);

  const updateSlot = (channelId: string, idx: number, patch: Partial<SlotItem>) => {
    setSlotsByChannel((prev) => {
      const current = [...(prev[channelId] || [])];
      current[idx] = { ...current[idx], ...patch };
      window.localStorage.setItem(`ycc_prod_${channelId}_${todayStr}`, JSON.stringify(current));
      return { ...prev, [channelId]: current };
    });
  };

  const cycleStage = (channelId: string, idx: number) => {
    const current = slotsByChannel[channelId]?.[idx]?.stage || 'IDEA';
    const next = STAGES[(STAGES.indexOf(current) + 1) % STAGES.length];
    updateSlot(channelId, idx, { stage: next });
  };

  const resetChannel = (ch: ChannelBasic) => {
    const fresh: SlotItem[] = Array.from({ length: ch.dailyUploadTarget }, (_, idx) => ({
      slot: idx + 1,
      title: `Video #${idx + 1}`,
      stage: idx < ch.todayUploads ? 'UPLOADED' : 'IDEA',
    }));
    window.localStorage.setItem(`ycc_prod_${ch.id}_${todayStr}`, JSON.stringify(fresh));
    setSlotsByChannel((prev) => ({ ...prev, [ch.id]: fresh }));
  };

  return (
    <MissionShell activeChannelsCount={channels.length}>
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-primary-container">
            <ListChecks className="w-4 h-4" />
            <span>DAILY PRODUCTION PIPELINE ({todayStr})</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface mt-1">
            Video Production Checklist
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Track today&apos;s {channels.reduce((s, c) => s + c.dailyUploadTarget, 0)} planned videos from Idea → Script → Editing → Ready → Uploaded.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {channels.map((ch) => {
            const slots = slotsByChannel[ch.id] || [];
            const readyOrUploaded = slots.filter(
              (s) => s.stage === 'READY' || s.stage === 'UPLOADED'
            ).length;
            return (
              <GlassCard key={ch.id} className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-on-surface">{ch.title}</h2>
                    <div className="font-mono text-xs text-on-surface-variant">
                      Pipeline: {readyOrUploaded}/{ch.dailyUploadTarget} Ready/Uploaded • Live YouTube: {ch.todayUploads}/{ch.dailyUploadTarget}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => resetChannel(ch)}
                    className="p-2 rounded-lg bg-surface-container-high border border-outline-variant text-on-surface-variant hover:text-on-surface"
                    title="Reset today's checklist"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {slots.map((slot, idx) => (
                    <div
                      key={slot.slot}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low border border-outline-variant/60"
                    >
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        {slot.stage === 'UPLOADED' ? (
                          <CheckCircle2 className="w-4 h-4 text-tertiary-fixed-dim flex-shrink-0" />
                        ) : (
                          <Circle className="w-4 h-4 text-on-surface-variant flex-shrink-0" />
                        )}
                        <input
                          type="text"
                          value={slot.title}
                          onChange={(e) => updateSlot(ch.id, idx, { title: e.target.value })}
                          className="w-full bg-transparent text-sm text-on-surface outline-none border-b border-transparent focus:border-primary-container/50"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => cycleStage(ch.id, idx)}
                        className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-all flex-shrink-0 ${STAGE_COLORS[slot.stage]}`}
                        title="Click to advance stage"
                      >
                        {slot.stage}
                      </button>
                    </div>
                  ))}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>
    </MissionShell>
  );
}
