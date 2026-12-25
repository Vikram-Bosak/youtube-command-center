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
  const outPath = path.join(root, 'public', 'data', 'dashboard.json');

  const config = JSON.parse(await fs.readFile(channelsConfigPath, 'utf8'));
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
    const todayUploads = videos.filter((v) => v.uploadDateLocal === todayLocal).length;
    const chId = meta?.youtubeChannelId || item.youtubeChannelId;

    const channelRecord = {
      id: chId,
      youtubeChannelId: chId,
      handle: meta?.handle || item.handle || null,
      title: meta?.title || item.handle || chId,
      avatarUrl: meta?.avatarUrl || null,
      nicheTag: item.nicheTag || 'Creator Channel',
      subscriberCount: meta?.subscriberCount ?? null,
      subscriberText: meta?.subscriberText ?? null,
      totalViews: meta?.totalViews ?? null,
      videoCount: meta?.videoCount ?? 0,
      dailyUploadTarget: Number(item.dailyUploadTarget || 1),
      targetUploadTime: item.targetUploadTime || '18:00',
      timezone: tz,
      isActive: true,
      syncStatus,
      lastSyncedAt: new Date().toISOString(),
      lastSyncError,
      todayUploads,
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
          timezone: tz,
        },
      });
    }
  }

  allVideos.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(getLocalDateString(d, 'Asia/Kolkata'));
  }

  const weeklyChart = days.map((date) => {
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
  const totalDailyTarget = channels.reduce((s, c) => s + c.dailyUploadTarget, 0);
  const totalSubscribers = channels.reduce((s, c) => s + (c.subscriberCount || 0), 0);
  const totalViews = channels.reduce((s, c) => s + (c.totalViews || 0), 0);

  const payload = {
    kpis: {
      totalChannels: channels.length,
      totalSubscribers,
      totalViews,
      totalTrackedVideos: allVideos.length,
      totalTodayUploads,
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
    recentVideos: allVideos.slice(0, 30),
    alerts: [],
    unreadAlertsCount: 0,
    settings: {
      autoSyncIntervalMinutes: 30,
      defaultTimezone: 'Asia/Kolkata',
      soundAlertsEnabled: true,
      browserNotificationsEnabled: false,
    },
  };

  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(payload, null, 2));
  console.log(`Synced ${channels.length} channels and ${allVideos.length} videos to public/data/dashboard.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
