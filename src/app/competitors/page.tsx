'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Radar, Eye, Users } from 'lucide-react';
import { MissionShell } from '@/components/layout/MissionShell';
import { GlassCard } from '@/components/ui/GlassCard';
import { apiGetDashboard } from '@/lib/client-api';
import { formatCompactNumber, formatLocalTime } from '@/lib/utils';

interface CompetitorChannel {
  id: string;
  handle: string | null;
  title: string;
  avatarUrl: string | null;
  nicheTag: string;
  subscriberCount: number | null;
  totalViews: number | null;
  todayUploads: number;
  latestVideos: Array<{
    id: string;
    title: string;
    url: string;
    thumbnailUrl: string | null;
    publishedAt: string;
    uploadDateLocal: string;
    viewCount: number;
    isShort: boolean;
  }>;
}

export default function CompetitorRadarPage() {
  const [competitors, setCompetitors] = useState<CompetitorChannel[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGetDashboard()
      .then((d) => setCompetitors(d.competitors || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <MissionShell>
      <div className="space-y-6">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs text-primary-container">
            <Radar className="w-4 h-4" />
            <span>ISOLATED RESEARCH RADAR</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-on-surface mt-1">
            Competitor Radar
          </h1>
          <p className="text-sm text-on-surface-variant mt-1">
            Track top ranking competitors separately without mixing their stats into your own channel KPIs.
          </p>
        </div>

        {loading ? (
          <GlassCard className="py-12 text-center font-mono text-sm text-on-surface-variant">
            Scanning competitor radar...
          </GlassCard>
        ) : competitors.length === 0 ? (
          <GlassCard className="py-12 text-center font-mono text-sm text-on-surface-variant">
            No competitor channels configured in data/competitors.json.
          </GlassCard>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {competitors.map((comp) => (
              <GlassCard key={comp.id} glow className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        comp.avatarUrl ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(comp.title)}&background=080e1d&color=00f3ff`
                      }
                      alt={comp.title}
                      className="w-12 h-12 rounded-xl object-cover border border-outline-variant"
                    />
                    <div>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-secondary-container/30 text-secondary border border-secondary/30">
                        {comp.nicheTag}
                      </span>
                      <h2 className="font-display text-lg font-bold text-on-surface mt-0.5">
                        {comp.title}
                      </h2>
                      <div className="font-mono text-xs text-on-surface-variant flex items-center gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3 h-3" /> {formatCompactNumber(comp.subscriberCount)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Eye className="w-3 h-3" /> {formatCompactNumber(comp.totalViews)}
                        </span>
                        <span className="text-primary-container">Today: {comp.todayUploads}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-mono text-[10px] text-on-surface-variant uppercase">
                    Latest Competitor Uploads
                  </div>
                  {comp.latestVideos.map((v) => (
                    <a
                      key={v.id}
                      href={v.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/60 hover:border-primary-container/50 transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-on-surface truncate">
                          {v.title}
                        </div>
                        <div className="font-mono text-[10px] text-on-surface-variant">
                          {v.uploadDateLocal} • {formatLocalTime(v.publishedAt)} •{' '}
                          {formatCompactNumber(v.viewCount)} views
                        </div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-primary-container flex-shrink-0" />
                    </a>
                  ))}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </div>
    </MissionShell>
  );
}
