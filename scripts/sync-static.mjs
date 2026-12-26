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

function getLocalHour(date = new Date(), timeZone = 'Asia/Kolkata') {
  try {
    const h = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hour12: false,
    }).format(date);
    return Number(h) % 24;
  } catch {
    return date.getUTCHours();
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
      const title = String(e.title || 'Untitled');
      const isShort =
        url.includes('/shorts/') ||
        /#shorts\b/i.test(title) ||
        /\bshorts\b/i.test(title);
      return {
        id: videoId,
        youtubeVideoId: videoId,
        title,
        url,
        thumbnailUrl: String(thumb['@_url'] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`),
        publishedAt: publishedAt.toISOString(),
        uploadDateLocal: getLocalDateString(publishedAt, timeZone),
        uploadHourLocal: getLocalHour(publishedAt, timeZone),
        viewCount: Number(stats['@_views'] || 0) || 0,
        likeCount: Number(rating['@_count'] || 0) || 0,
        isShort,
      };
    })
    .filter(Boolean);
}

function computeStreak(channelHistory, todayLocal, target) {
  let streak = 0;
  const cursor = new Date(`${todayLocal}T00:00:00Z`);
  // Check today first; if today is not met yet, start checking from yesterday
  const todayCount = channelHistory?.[todayLocal]?.uploadsCount || 0;
  if (todayCount >= target) {
    streak += 1;
  }
  for (let i = 1; i <= 60; i++) {
    const d = new Date(cursor);
    d.setUTCDate(d.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    const count = channelHistory?.[key]?.uploadsCount || 0;
    if (count >= target) {
      streak += 1;
    } else {
      break;
    }
  }
  return streak;
}

async function sendTelegramMessage(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    console.log('Sent Telegram notification.');
  } catch (err) {
    console.warn('Telegram notification failed:', err);
  }
}

async function main() {
  const root = process.cwd();
  const channelsConfigPath = path.join(root, 'data', 'channels.json');
  const competitorsConfigPath = path.join(root, 'data', 'competitors.json');
  const historyPath = path.join(root, 'data', 'history.json');
  const outPath = path.join(root, 'public', 'data', 'dashboard.json');

  const config = JSON.parse(await fs.readFile(channelsConfigPath, 'utf8'));
  let competitorsConfig = [];
  try {
    competitorsConfig = JSON.parse(await fs.readFile(competitorsConfigPath, 'utf8'));
  } catch {
    competitorsConfig = [];
  }

  let history = {};
  try {
    history = JSON.parse(await fs.readFile(historyPath, 'utf8'));
  } catch {
    history = {};
  }
  if (!history._videoViews) history._videoViews = {};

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
    const target = Number(item.dailyUploadTarget || 1);

    // Outlier & 3h Velocity calculation per video
    const avgViews =
      videos.length > 0
        ? videos.reduce((s, v) => s + (v.viewCount || 0), 0) / videos.length
        : 0;

    const enrichedVideos = videos.map((v) => {
      const prevViews = history._videoViews[v.youtubeVideoId]?.views;
      const viewsVelocity3h =
        typeof prevViews === 'number' && v.viewCount >= prevViews
          ? v.viewCount - prevViews
          : 0;
      history._videoViews[v.youtubeVideoId] = {
        views: v.viewCount,
        updatedAt: new Date().toISOString(),
      };
      const outlierScore =
        avgViews > 0 ? Number((v.viewCount / avgViews).toFixed(2)) : 1;
      return {
        ...v,
        viewsVelocity3h,
        outlierScore,
        isOutlier: outlierScore >= 2.0 && v.viewCount >= 100,
      };
    });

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
      targetCount: target,
      subscriberCount: currentSubs,
      totalViews: currentViews,
      subsGained: subsGainedToday,
      viewsGained: viewsGainedToday,
      updatedAt: new Date().toISOString(),
    };

    const streakDays = computeStreak(history[chId], todayLocal, target);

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
      dailyUploadTarget: target,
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
      streakDays,
      avgVideoViews: Math.round(avgViews),
      latestVideo: enrichedVideos[0] || null,
      videos: enrichedVideos,
    };

    channels.push(channelRecord);
    for (const v of enrichedVideos) {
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

  // Best Upload Time Analysis (hour slots 0..23 IST)
  const hourBuckets = {};
  for (const v of allVideos) {
    const h = v.uploadHourLocal ?? 0;
    if (!hourBuckets[h]) hourBuckets[h] = { hour: h, count: 0, totalViews: 0 };
    hourBuckets[h].count += 1;
    hourBuckets[h].totalViews += v.viewCount || 0;
  }
  const bestUploadHours = Object.values(hourBuckets)
    .map((b) => ({
      hour: b.hour,
      label: `${String(b.hour).padStart(2, '0')}:00 IST`,
      uploads: b.count,
      avgViews: Math.round(b.totalViews / b.count),
    }))
    .sort((a, b) => b.avgViews - a.avgViews);

  // Sync Competitor Radar channels (strictly separate from user channels)
  const competitors = [];
  for (const comp of competitorsConfig) {
    const tz = comp.timezone || 'Asia/Kolkata';
    try {
      const meta = await resolveChannelMeta(comp.handle || comp.youtubeChannelId);
      const resolvedId = meta?.youtubeChannelId || comp.youtubeChannelId;
      const vids = await fetchRssVideos(resolvedId, tz);
      const todayLocal = getLocalDateString(new Date(), tz);
      competitors.push({
        id: resolvedId,
        youtubeChannelId: resolvedId,
        handle: meta?.handle || comp.handle || null,
        title: meta?.title || comp.handle || resolvedId,
        avatarUrl: meta?.avatarUrl || null,
        nicheTag: comp.nicheTag || 'Competitor',
        subscriberCount: meta?.subscriberCount ?? null,
        totalViews: meta?.totalViews ?? null,
        todayUploads: vids.filter((v) => v.uploadDateLocal === todayLocal).length,
        latestVideos: vids.slice(0, 6),
        lastSyncedAt: new Date().toISOString(),
      });
    } catch {
      // Non-fatal for competitor radar
    }
  }

  // 14-day daily matrix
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
    competitors,
    bestUploadHours,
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

  // Optional Telegram Bot Alert / 3h Summary
  if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    const lines = channels.map(
      (c) =>
        `• <b>${c.title}</b>: ${c.todayUploads}/${c.dailyUploadTarget} uploads | ${c.subscriberCount ?? '—'} subs | Streak: ${c.streakDays}d`
    );
    const msg = `<b>🚀 YouTube Command Center (3h Sync)</b>\nToday Total: <b>${totalTodayUploads}/${totalDailyTarget}</b>\n\n${lines.join('\n')}`;
    await sendTelegramMessage(msg);
  }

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

  console.log(
    `Synced ${channels.length} channels, ${competitors.length} competitors, and ${allVideos.length} videos.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
