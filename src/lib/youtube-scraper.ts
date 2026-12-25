import { XMLParser } from 'fast-xml-parser';
import { parseCompactNumber } from './utils';

export interface ResolvedChannelMeta {
  youtubeChannelId: string;
  handle: string | null;
  title: string;
  avatarUrl: string | null;
  subscriberCount: number | null;
  subscriberText: string | null;
  totalViews: number | null;
  videoCount: number;
}

export interface RssVideoItem {
  youtubeVideoId: string;
  title: string;
  url: string;
  thumbnailUrl: string | null;
  publishedAt: Date;
  viewCount: number;
  likeCount: number;
  isShort: boolean;
}

const USER_AGENT =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function normalizeChannelInput(input: string): { url: string; handle: string | null; channelId: string | null } {
  const trimmed = input.trim();
  if (/^UC[\w-]{20,}$/.test(trimmed)) {
    return {
      url: `https://www.youtube.com/channel/${trimmed}/about`,
      handle: null,
      channelId: trimmed,
    };
  }
  if (trimmed.startsWith('@')) {
    return {
      url: `https://www.youtube.com/${trimmed}/about`,
      handle: trimmed,
      channelId: null,
    };
  }
  if (trimmed.includes('youtube.com')) {
    const cleanUrl = trimmed.split('?')[0].replace(/\/$/, '');
    const handleMatch = cleanUrl.match(/youtube\.com\/(@[^/]+)/);
    const idMatch = cleanUrl.match(/youtube\.com\/channel\/(UC[\w-]+)/);
    return {
      url: `${cleanUrl.replace(/\/(videos|shorts|streams|about)$/, '')}/about`,
      handle: handleMatch ? handleMatch[1] : null,
      channelId: idMatch ? idMatch[1] : null,
    };
  }
  const withAt = `@${trimmed}`;
  return {
    url: `https://www.youtube.com/${withAt}/about`,
    handle: withAt,
    channelId: null,
  };
}

/**
 * Fetches public YouTube channel metadata (ID, title, handle, avatar, subscribers, views, video count)
 * WITHOUT requiring any YouTube Data API key or OAuth.
 */
export async function resolveYouTubeChannel(input: string): Promise<ResolvedChannelMeta> {
  const { url, handle: guessedHandle, channelId: guessedId } = normalizeChannelInput(input);

  const res = await fetch(url, {
    headers: {
      'User-Agent': USER_AGENT,
      'Accept-Language': 'en-US,en;q=0.9',
    },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch YouTube channel page (HTTP ${res.status})`);
  }

  const html = await res.text();

  // Extract channelId
  const channelIdMatch =
    html.match(/"externalId":"(UC[\w-]{20,})"/) ||
    html.match(/<meta itemprop="identifier" content="(UC[\w-]{20,})"/) ||
    html.match(/channel_id=(UC[\w-]{20,})/);
  const youtubeChannelId = channelIdMatch?.[1] || guessedId;
  if (!youtubeChannelId) {
    throw new Error('Could not resolve YouTube Channel ID from the provided handle or URL.');
  }

  // Extract title
  const titleMatch =
    html.match(/<meta property="og:title" content="([^"]+)"/) ||
    html.match(/"title":"([^"]+)","description"/);
  const title = titleMatch?.[1]?.replace(/\\u0026/g, '&') || guessedHandle || youtubeChannelId;

  // Extract avatar
  const avatarMatch = html.match(/<meta property="og:image" content="([^"]+)"/);
  const avatarUrl = avatarMatch?.[1] || null;

  // Extract handle
  const handleMatch = html.match(/"vanityChannelUrl":"https?:\/\/www\.youtube\.com\/(@[^"]+)"/);
  const handle = handleMatch?.[1] || guessedHandle || null;

  // Extract subscriber text & count
  const subTextMatch =
    html.match(/"subscriberCountText":"([^"]+)"/) ||
    html.match(/"subscriberCountText":\{"simpleText":"([^"]+)"\}/) ||
    html.match(/([\d.,]+\s*[KMB]?\s*subscribers?)/i);
  const subscriberText = subTextMatch?.[1] || null;
  const subscriberCount = parseCompactNumber(subscriberText);

  // Extract total views from aboutChannelViewModel
  const viewsMatch =
    html.match(/"viewCountText":"([\d,]+)\s*views?"/i) ||
    html.match(/"viewCountText":\{"simpleText":"([\d,]+)\s*views?"\}/i);
  const totalViews = viewsMatch?.[1] ? Number(viewsMatch[1].replace(/,/g, '')) : null;

  // Extract total video count
  const videoCountMatch =
    html.match(/"videoCountText":"([\d,.]+[KMB]?)\s*videos?"/i) ||
    html.match(/"videosCountText":\{"runs":\[\{"text":"([\d,]+)"\}/i);
  const videoCount = parseCompactNumber(videoCountMatch?.[1]) ?? 0;

  return {
    youtubeChannelId,
    handle,
    title,
    avatarUrl,
    subscriberCount,
    subscriberText,
    totalViews: totalViews && !Number.isNaN(totalViews) ? totalViews : null,
    videoCount,
  };
}

/**
 * Fetches latest ~15 public uploads for a channel via YouTube's official public RSS/Atom feed.
 * Zero API key, zero quota cost.
 */
export async function fetchChannelRssVideos(youtubeChannelId: string): Promise<RssVideoItem[]> {
  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(youtubeChannelId)}`;
  const res = await fetch(feedUrl, {
    headers: { 'User-Agent': USER_AGENT },
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`YouTube RSS feed returned HTTP ${res.status}`);
  }

  const xml = await res.text();
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });
  const parsed = parser.parse(xml);
  const rawEntries = parsed?.feed?.entry;
  if (!rawEntries) return [];

  const entries = Array.isArray(rawEntries) ? rawEntries : [rawEntries];
  return entries
    .map((entry: Record<string, unknown>): RssVideoItem | null => {
      const videoId = String(entry['yt:videoId'] || '');
      if (!videoId) return null;

      const mediaGroup = (entry['media:group'] || {}) as Record<string, unknown>;
      const mediaThumb = (mediaGroup['media:thumbnail'] || {}) as Record<string, unknown>;
      const mediaCommunity = (mediaGroup['media:community'] || {}) as Record<string, unknown>;
      const mediaStats = (mediaCommunity['media:statistics'] || {}) as Record<string, unknown>;
      const mediaRating = (mediaCommunity['media:starRating'] || {}) as Record<string, unknown>;
      const linkObj = (entry['link'] || {}) as Record<string, unknown>;

      const url = String(linkObj['@_href'] || `https://www.youtube.com/watch?v=${videoId}`);
      const isShort = url.includes('/shorts/');

      return {
        youtubeVideoId: videoId,
        title: String(entry['title'] || 'Untitled Video'),
        url,
        thumbnailUrl: String(mediaThumb['@_url'] || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`),
        publishedAt: new Date(String(entry['published'] || new Date().toISOString())),
        viewCount: Number(mediaStats['@_views'] || 0) || 0,
        likeCount: Number(mediaRating['@_count'] || 0) || 0,
        isShort,
      };
    })
    .filter((v): v is RssVideoItem => v !== null);
}
