import fs from 'node:fs/promises';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function parseCompactNumber(text) {
  if (!text) return null;
  const cleaned = text.replace(/,/g, '').trim();
  const match = cleaned.match(/([\d.]+)\s*([KMB])?/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (Number.isNaN(value)) return null;
  const suffix = (match[2] || '').toUpperCase();
  if (suffix === 'B') return Math.round(value * 1_000_000_000);
  if (suffix === 'M') return Math.round(value * 1_000_000);
  if (suffix === 'K') return Math.round(value * 1_000);
  return Math.round(value);
}

function getLocalDateString(date = new Date(), timeZone = 'Asia/Kolkata') {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

async function resolveChannelMeta(handleOrId) {
  const target = handleOrId.startsWith('@')
    ? `https://www.youtube.com/${handleOrId}/about`
    : `https://www.youtube.com/channel/${handleOrId}/about`;

  const res = await fetch(target, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${target}`);
  const html = await res.text();

  const channelIdMatch =
    html.match(/"externalId":"(UC[\w-]{20,})"/) ||
    html.match(/<meta itemprop="identifier" content="(UC[\w-]{20,})"/);
  const titleMatch =
    html.match(/<meta property="og:title" content="([^"]+)"/) ||
    html.match(/"title":"([^"]+)","description"/);
  const avatarMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const handleMatch = html.match(/"vanityChannelUrl":"https?:\/\/www\.youtube\.com\/(@[^"]+)"/);
  const subTextMatch =
    html.match(/"subscriberCountText":"([^"]+)"/) ||
    html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"\}/) ||
    html.match(/([\d.,]+\s*[KMB]?\s*subscribers?)/i);
  const viewsMatch =
    html.match(/"viewCountText":"([\d,]+)\s*views?"/i) ||
    html.match(/"viewCountText":\{"simpleText":"([\d,]+)\s*views?"\}/i);
  const videoCountMatch =
    html.match(/"videoCountText":"([\d,.]+[KMB]?)\s*videos?"/i) ||
    html.match(/"videosCountText":\{"runs":\[\{"text":"([\d,]+)"\}/i);

  const subscriberText = subTextMatch?.[1] || null;
  return {
    youtubeChannelId: channelIdMatch?.[1] || handleOrId,
    handle: handleMatch?.[1] || (handleOrId.startsWith('@') ? handleOrId : null),
    title: titleMatch?.[1]?.replace(/\\u0026/g, '&') || handleOrId,
    avatarUrl: avatarMatch?.[1] || null,
    subscriberText,
    subscriberCount: parseCompactNumber(subscriberText),
    totalViews: viewsMatch?.[1] ? Number(viewsMatch[1].replace(/,/g, '')) : null,
    videoCount: parseCompactNumber(videoCountMatch?.[1]) ?? 0,
  };
}

async function fetchRssVideos(youtubeChannelId, timeZone) {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(youtubeChannelId)}`;
  const res = await fetch(feedUrl, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`RSS HTTP ${res.status}`);
  const xml = await res.text();
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const parsed = parser.parse(xml);
  const raw = parsed?.feed?.entry;
  if (!raw) return [];
  const entries = Array.isArray(raw) ? raw : [raw];
  return entries
    .map((e) => {
      const videoId = String(e['yt:videoId'] || '');
      if (!videoId) return null;
      const mg = e['media:group'] || {};
      const thumb = mg['media:thumbnail'] || {};
      const stats = mg['media:community']?.['media:statistics'] || {};
      const rating = mg['media:community']?.['media:starRating'] || {};
      const publishedAt = new Date(String(e.published || new Date().toISOString()));
      const url = String(e.link?.['@_href'] || `https://www.youtube.com/watch?v=${videoId}`);
      return {
        id: videoId,
        youtubeVideoId: videoId,
        title: String(e.title || 'Untitled'),
        url,
        thumbnailUrl: String(thumb['@_url'] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`),
        publishedAt: publishedAt.toISOString(),
        uploadDateLocal: getLocalDateString(publishedAt, timeZone),
        viewCount: Number(stats['@_views'] || 0) || 0,
        likeCount: Number(rating['@_count'] || 0) || 0,
        isShort: url.includes('/shorts/'),
      };
    })
    .filter(Boolean);
}

async function main() {
  const root = process.cwd();
  const channelsConfigPath = path.join(root, 'data', 'channels.json');
  const historyPath = path.join(root, 'data', 'history.json');
  const outPath = path.join(root, 'public', 'data', 'dashboard.json');

  const config = JSON.parse(await fs.readFile(channelsConfigPath, 'utf8'));
  let history = {};
  try {
    history = JSON.parse(await fs.readFile(historyPath, 'utf8'));
  } catch {
    history = {};
  }

  const channels = [];
  const allVideos = [];

  for (const item of config) {
    const tz = item.timezone || 'Asia/Kolkata';
    let meta = null;
    let videos = [];
    let syncStatus = 'LIVE_SYNC';
    let lastSyncError = null;

    try {
      meta = await resolveChannelMeta(item.handle || item.youtubeChannelId);
      const resolvedId = meta?.youtubeChannelId || item.youtubeChannelId;
      videos = await fetchRssVideos(resolvedId, tz);
    } catch (err) {
      syncStatus = 'ERROR';
      lastSyncError = err instanceof Error ? err.message : 'Sync failed';
    }

    const todayLocal = getLocalDateString(new Date(), tz);
    const yestDate = new Date();
    yestDate.setDate(yestDate.getDate() - 1);
    const yesterdayLocal = getLocalDateString(yestDate, tz);

    const todayUploads = videos.filter((v) => v.uploadDateLocal === todayLocal).length;
    const yesterdayUploads = videos.filter((v) => v.uploadDateLocal === yesterdayLocal).length;
    const chId = meta?.youtubeChannelId || item.youtubeChannelId;

    // Preserve historical daily snapshots in data/history.json
    if (!history[chId]) history[chId] = {};
    const prevDates = Object.keys(history[chId])
      .filter((d) => d < todayLocal)
      .sort();
    const lastPrevDate = prevDates[prevDates.length - 1];
    const prevSnap = lastPrevDate ? history[chId][lastPrevDate] : null;

    const currentSubs = meta?.subscriberCount ?? null;
    const currentViews = meta?.totalViews ?? null;
    const subsGainedToday =
      currentSubs !== null && prevSnap?.subscriberCount != null
        ? currentSubs - prevSnap.subscriberCount
        : 0;
    const viewsGainedToday =
      currentViews !== null && prevSnap?.totalViews != null
        ? currentViews - prevSnap.totalViews
        : 0;

    history[chId][todayLocal] = {
      uploadsCount: todayUploads,
      targetCount: Number(item.dailyUploadTarget || 1),
      subscriberCount: currentSubs,
      totalViews: currentViews,
      subsGained: subsGainedToday,
      viewsGained: viewsGainedToday,
      updatedAt: new Date().toISOString(),
    };

    const channelRecord = {
      id: chId,
      youtubeChannelId: chId,
      handle: meta?.handle || item.handle || null,
      title: meta?.title || item.handle || chId,
      avatarUrl: meta?.avatarUrl || null,
      nicheTag: item.nicheTag || 'Creator Channel',
      subscriberCount: currentSubs,
      subscriberText: meta?.subscriberText ?? null,
      totalViews: currentViews,
      videoCount: meta?.videoCount ?? 0,
      dailyUploadTarget: Number(item.dailyUploadTarget || 1),
      targetUploadTime: item.targetUploadTime || '18:00',
      timezone: tz,
      isActive: true,
      syncStatus,
      lastSyncedAt: new Date().toISOString(),
      lastSyncError,
      todayUploads,
      yesterdayUploads,
      subsGainedToday,
      viewsGainedToday,
      latestVideo: videos[0] || null,
      videos,
    };

    channels.push(channelRecord);
    for (const v of videos) {
      allVideos.push({
        ...v,
        channel: {
          id: chId,
          title: channelRecord.title,
          handle: channelRecord.handle,
          avatarUrl: channelRecord.avatarUrl,
          subscriberCount: currentSubs,
          timezone: tz,
        },
      });
    }
  }

  allVideos.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  // Build 14-day daily matrix (uploads, views gained, subs gained)
  const days14 = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days14.push(getLocalDateString(d, 'Asia/Kolkata'));
  }

  const dailyMatrix = [...days14].reverse().map((date) => {
    const byChannel = {};
    const channelSnapshots = {};
    let totalUploads = 0;
    let totalSubsGained = 0;
    let totalViewsGained = 0;

    for (const ch of channels) {
      const vidCount = allVideos.filter(
        (v) => v.channel.id === ch.id && v.uploadDateLocal === date
      ).length;
      const snap = history[ch.id]?.[date];
      const count = Math.max(vidCount, snap?.uploadsCount || 0);
      byChannel[ch.id] = count;
      channelSnapshots[ch.id] = {
        uploadsCount: count,
        subscriberCount: snap?.subscriberCount ?? null,
        totalViews: snap?.totalViews ?? null,
        subsGained: snap?.subsGained ?? 0,
        viewsGained: snap?.viewsGained ?? 0,
      };
      totalUploads += count;
      totalSubsGained += snap?.subsGained || 0;
      totalViewsGained += snap?.viewsGained || 0;
    }

    return {
      date,
      totalUploads,
      totalSubsGained,
      totalViewsGained,
      byChannel,
      channelSnapshots,
    };
  });

  const weeklyChart = days14.slice(-7).map((date) => {
    const dayVids = allVideos.filter((v) => v.uploadDateLocal === date);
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

  const totalTodayUploads = channels.reduce((s, c) => s + c.todayUploads, 0);
  const totalYesterdayUploads = channels.reduce((s, c) => s + c.yesterdayUploads, 0);
  const totalDailyTarget = channels.reduce((s, c) => s + c.dailyUploadTarget, 0);
  const totalSubscribers = channels.reduce((s, c) => s + (c.subscriberCount || 0), 0);
  const totalViews = channels.reduce((s, c) => s + (c.totalViews || 0), 0);
  const totalSubsGainedToday = channels.reduce((s, c) => s + (c.subsGainedToday || 0), 0);
  const totalViewsGainedToday = channels.reduce((s, c) => s + (c.viewsGainedToday || 0), 0);

  const payload = {
    kpis: {
      totalChannels: channels.length,
      totalSubscribers,
      totalViews,
      totalTrackedVideos: allVideos.length,
      totalTodayUploads,
      totalYesterdayUploads,
      totalSubsGainedToday,
      totalViewsGainedToday,
      totalDailyTarget,
      remainingUploads: Math.max(0, totalDailyTarget - totalTodayUploads),
      progressPercent:
        totalDailyTarget > 0
          ? Math.min(100, Math.round((totalTodayUploads / totalDailyTarget) * 100))
          : 100,
      lastSyncedAt: new Date().toISOString(),
    },
    channels,
    weeklyChart,
    dailyMatrix,
    recentVideos: allVideos,
    alerts: [],
    unreadAlertsCount: 0,
    settings: {
      autoSyncIntervalMinutes: 180,
      defaultTimezone: 'Asia/Kolkata',
      soundAlertsEnabled: true,
      browserNotificationsEnabled: false,
    },
  };

  await fs.mkdir(path.dirname(historyPath), { recursive: true });
  await fs.writeFile(historyPath, JSON.stringify(history, null, 2));
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(payload, null, 2));

  // Optional Google Sheet Webhook Push
  const webhookUrl = process.env.GOOGLE_SHEET_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          syncedAt: payload.kpis.lastSyncedAt,
          channels: channels.map((c) => ({
            title: c.title,
            handle: c.handle,
            subscribers: c.subscriberCount,
            totalViews: c.totalViews,
            todayUploads: c.todayUploads,
            dailyTarget: c.dailyUploadTarget,
            subsGainedToday: c.subsGainedToday,
            viewsGainedToday: c.viewsGainedToday,
          })),
          videos: allVideos.slice(0, 30).map((v) => ({
            channel: v.channel.title,
            title: v.title,
            url: v.url,
            uploadDateLocal: v.uploadDateLocal,
            publishedAt: v.publishedAt,
            views: v.viewCount,
            likes: v.likeCount,
          })),
        }),
      });
      console.log('Pushed telemetry to Google Sheet Webhook.');
    } catch (err) {
      console.warn('Google Sheet webhook push failed:', err);
    }
  }

  console.log(`Synced ${channels.length} channels and ${allVideos.length} videos to public/data/dashboard.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
