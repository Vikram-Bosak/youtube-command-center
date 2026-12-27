import { computeTargetCountdown } from './utils';

export const IS_STATIC_EXPORT = process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true';
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
const GITHUB_REPO = process.env.NEXT_PUBLIC_GITHUB_REPO || 'Vikram-Bosak/youtube-command-center';

const LS_OVERRIDES = 'ycc_channel_overrides_v1';
const LS_READ_ALERTS = 'ycc_read_alerts_v1';
const LS_SETTINGS = 'ycc_settings_v1';
const LS_GH_PAT = 'ycc_github_pat_v1';

function readJsonLS<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonLS(key: string, value: unknown) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(value));
}

export function getSavedGithubPat(): string {
  if (typeof window === 'undefined') return '';
  return window.localStorage.getItem(LS_GH_PAT) || '';
}

export function saveGithubPat(pat: string) {
  if (typeof window === 'undefined') return;
  if (pat.trim()) {
    window.localStorage.setItem(LS_GH_PAT, pat.trim());
  } else {
    window.localStorage.removeItem(LS_GH_PAT);
  }
}

async function fetchStaticDashboard() {
  const res = await fetch(`${BASE_PATH}/data/dashboard.json?t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to load static dashboard.json');
  const raw = await res.json();

  const overrides = readJsonLS<
    Record<string, { dailyUploadTarget?: number; targetUploadTime?: string; nicheTag?: string; deleted?: boolean }>
  >(LS_OVERRIDES, {});
  const readAlerts = new Set(readJsonLS<string[]>(LS_READ_ALERTS, []));
  const savedSettings = readJsonLS<Record<string, unknown>>(LS_SETTINGS, {});

  const channels = (raw.channels || [])
    .filter((ch: { id: string }) => !overrides[ch.id]?.deleted)
    .map((ch: Record<string, unknown>) => {
      const ov = overrides[String(ch.id)] || {};
      return {
        ...ch,
        dailyUploadTarget: ov.dailyUploadTarget ?? ch.dailyUploadTarget,
        targetUploadTime: ov.targetUploadTime ?? ch.targetUploadTime,
        nicheTag: ov.nicheTag ?? ch.nicheTag,
      };
    });

  const alerts: Array<{
    id: string;
    type: string;
    severity: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
    channel: { id: string; title: string } | null;
  }> = [];

  for (const ch of channels) {
    const todayUploads = Number(ch.todayUploads || 0);
    const target = Number(ch.dailyUploadTarget || 1);
    const targetTime = String(ch.targetUploadTime || '07:00');
    const tz = String(ch.timezone || 'Asia/Kolkata');

    if (todayUploads >= target) {
      const id = `${ch.id}:COMPLETED`;
      alerts.push({
        id,
        type: 'UPLOAD_COMPLETED',
        severity: 'SUCCESS',
        title: `Daily Target Met: ${ch.title}`,
        message: `${todayUploads}/${target} uploads completed today.`,
        isRead: readAlerts.has(id),
        createdAt: String(ch.lastSyncedAt || new Date().toISOString()),
        channel: { id: String(ch.id), title: String(ch.title) },
      });
    } else {
      const cd = computeTargetCountdown(targetTime, todayUploads, target, tz);
      if (cd.isPartialDone) {
        const id = `${ch.id}:PARTIAL`;
        alerts.push({
          id,
          type: 'WINDOW_PARTIAL',
          severity: 'INFO',
          title: `Uploaded in Window: ${ch.title}`,
          message: `${todayUploads}/${target} uploaded in today's 02:00–${targetTime} AM IST window. Next window starts at 02:00 AM IST.`,
          isRead: readAlerts.has(id),
          createdAt: String(ch.lastSyncedAt || new Date().toISOString()),
          channel: { id: String(ch.id), title: String(ch.title) },
        });
      } else if (cd.isOverdue) {
        const id = `${ch.id}:OVERDUE`;
        alerts.push({
          id,
          type: 'TARGET_OVERDUE',
          severity: 'CRITICAL',
          title: `Upload Overdue: ${ch.title}`,
          message: `${todayUploads}/${target} uploaded. Window (02:00–${targetTime} IST) has passed (${cd.label}).`,
          isRead: readAlerts.has(id),
          createdAt: new Date().toISOString(),
          channel: { id: String(ch.id), title: String(ch.title) },
        });
      } else if (cd.isApproaching) {
        const id = `${ch.id}:APPROACHING`;
        alerts.push({
          id,
          type: 'TARGET_APPROACHING',
          severity: 'WARNING',
          title: `Upload Deadline Approaching: ${ch.title}`,
          message: `${target - todayUploads} upload(s) remaining before ${targetTime} IST (${cd.label}).`,
          isRead: readAlerts.has(id),
          createdAt: new Date().toISOString(),
          channel: { id: String(ch.id), title: String(ch.title) },
        });
      }
    }
  }

  const totalTodayUploads = channels.reduce((s: number, c: { todayUploads: number }) => s + (c.todayUploads || 0), 0);
  const totalDailyTarget = channels.reduce((s: number, c: { dailyUploadTarget: number }) => s + (c.dailyUploadTarget || 1), 0);
  const totalSubscribers = channels.reduce((s: number, c: { subscriberCount: number | null }) => s + (c.subscriberCount || 0), 0);
  const totalViews = channels.reduce((s: number, c: { totalViews: number | null }) => s + (c.totalViews || 0), 0);

  return {
    ...raw,
    kpis: {
      ...raw.kpis,
      totalChannels: channels.length,
      totalSubscribers,
      totalViews,
      totalTodayUploads,
      totalDailyTarget,
      remainingUploads: Math.max(0, totalDailyTarget - totalTodayUploads),
      progressPercent:
        totalDailyTarget > 0 ? Math.min(100, Math.round((totalTodayUploads / totalDailyTarget) * 100)) : 100,
    },
    channels,
    alerts,
    unreadAlertsCount: alerts.filter((a) => !a.isRead).length,
    settings: {
      ...raw.settings,
      ...savedSettings,
    },
  };
}

export async function apiGetDashboard() {
  if (IS_STATIC_EXPORT) return fetchStaticDashboard();
  const res = await fetch('/api/dashboard', { cache: 'no-store' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load dashboard');
  return data;
}

export async function apiGetChannels() {
  if (IS_STATIC_EXPORT) {
    const d = await fetchStaticDashboard();
    return { channels: d.channels };
  }
  const res = await fetch('/api/channels', { cache: 'no-store' });
  return res.json();
}

export async function apiGetChannelById(id: string) {
  if (IS_STATIC_EXPORT) {
    const d = await fetchStaticDashboard();
    const ch = d.channels.find((c: { id: string }) => c.id === id);
    return { channel: ch || null };
  }
  const res = await fetch(`/api/channels/${id}`, { cache: 'no-store' });
  return res.json();
}

export async function apiUpdateChannel(
  id: string,
  payload: { dailyUploadTarget?: number; targetUploadTime?: string; nicheTag?: string }
) {
  if (IS_STATIC_EXPORT) {
    const overrides = readJsonLS<Record<string, Record<string, unknown>>>(LS_OVERRIDES, {});
    overrides[id] = { ...(overrides[id] || {}), ...payload };
    writeJsonLS(LS_OVERRIDES, overrides);
    return { ok: true };
  }
  const res = await fetch(`/api/channels/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function apiDeleteChannel(id: string) {
  if (IS_STATIC_EXPORT) {
    const overrides = readJsonLS<Record<string, Record<string, unknown>>>(LS_OVERRIDES, {});
    overrides[id] = { ...(overrides[id] || {}), deleted: true };
    writeJsonLS(LS_OVERRIDES, overrides);
    return { deleted: true };
  }
  const res = await fetch(`/api/channels/${id}`, { method: 'DELETE' });
  return res.json();
}

export async function apiAddChannel(payload: {
  input: string;
  nicheTag: string;
  dailyUploadTarget: number;
  targetUploadTime: string;
  timezone: string;
}) {
  if (IS_STATIC_EXPORT) {
    const pat = getSavedGithubPat();
    if (!pat) {
      throw new Error(
        'On GitHub Pages, enter your GitHub PAT in Settings to add new channels directly to the repository, or edit data/channels.json on GitHub.'
      );
    }
    // Fetch current data/channels.json from GitHub API and append
    const apiBase = `https://api.github.com/repos/${GITHUB_REPO}/contents/data/channels.json`;
    const fileRes = await fetch(apiBase, {
      headers: { Authorization: `Bearer ${pat}`, Accept: 'application/vnd.github+json' },
    });
    if (!fileRes.ok) throw new Error('Could not read data/channels.json from GitHub (check PAT permissions).');
    const fileJson = await fileRes.json();
    const currentList = JSON.parse(atob(fileJson.content.replace(/\n/g, '')));
    const trimmed = payload.input.trim();
    const isUc = /^UC[\w-]{20,}$/.test(trimmed);
    const handle = trimmed.startsWith('@') ? trimmed : isUc ? null : `@${trimmed.replace(/^.*youtube\.com\/@?/, '').split('/')[0]}`;
    currentList.push({
      youtubeChannelId: isUc ? trimmed : handle,
      handle: handle || undefined,
      nicheTag: payload.nicheTag,
      dailyUploadTarget: payload.dailyUploadTarget,
      targetUploadTime: payload.targetUploadTime,
      timezone: payload.timezone,
    });

    const updateRes = await fetch(apiBase, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${pat}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `chore: add channel ${trimmed} via Command Center`,
        content: btoa(JSON.stringify(currentList, null, 2)),
        sha: fileJson.sha,
      }),
    });
    if (!updateRes.ok) throw new Error('Failed to commit new channel to GitHub.');
    return { queued: true };
  }

  const res = await fetch('/api/channels', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to add channel');
  return data;
}

export async function apiTriggerSync(channelId?: string) {
  if (IS_STATIC_EXPORT) {
    const pat = getSavedGithubPat();
    if (pat) {
      await fetch(
        `https://api.github.com/repos/${GITHUB_REPO}/actions/workflows/deploy-pages.yml/dispatches`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${pat}`,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ref: 'main' }),
        }
      );
    }
    return fetchStaticDashboard();
  }
  await fetch('/api/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(channelId ? { channelId } : {}),
  });
}

export async function apiGetAlerts() {
  if (IS_STATIC_EXPORT) {
    const d = await fetchStaticDashboard();
    return { alerts: d.alerts };
  }
  const res = await fetch('/api/alerts', { cache: 'no-store' });
  return res.json();
}

export async function apiMarkAllAlertsRead() {
  if (IS_STATIC_EXPORT) {
    const d = await fetchStaticDashboard();
    const ids = d.alerts.map((a: { id: string }) => a.id);
    writeJsonLS(LS_READ_ALERTS, ids);
    return { ok: true };
  }
  await fetch('/api/alerts', { method: 'PATCH', body: JSON.stringify({}) });
}

export async function apiGetSettings() {
  if (IS_STATIC_EXPORT) {
    const d = await fetchStaticDashboard();
    return d.settings;
  }
  const res = await fetch('/api/settings', { cache: 'no-store' });
  return res.json();
}

export async function apiSaveSettings(payload: Record<string, unknown>) {
  if (IS_STATIC_EXPORT) {
    const current = readJsonLS<Record<string, unknown>>(LS_SETTINGS, {});
    writeJsonLS(LS_SETTINGS, { ...current, ...payload });
    return { ok: true };
  }
  const res = await fetch('/api/settings', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function downloadCsvExport() {
  if (!IS_STATIC_EXPORT) {
    window.location.href = '/api/export';
    return;
  }
  const d = await fetchStaticDashboard();
  const headers = ['Channel', 'Handle', 'Channel ID', 'Daily Target', 'Upload Date', 'Published UTC', 'Video Title', 'Video URL', 'Views'];
  const rows = (d.recentVideos || []).map((v: Record<string, unknown>) => {
    const ch = (v.channel || {}) as Record<string, unknown>;
    return [ch.title, ch.handle || '', ch.id, '', v.uploadDateLocal, v.publishedAt, v.title, v.url, v.viewCount]
      .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
      .join(',');
  });
  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `youtube-command-center-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
