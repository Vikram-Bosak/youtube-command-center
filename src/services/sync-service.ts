import { prisma } from '@/lib/prisma';
import { fetchChannelRssVideos, resolveYouTubeChannel } from '@/lib/youtube-scraper';
import { computeTargetCountdown, getLocalDateString } from '@/lib/utils';

async function createDedupedAlert(params: {
  channelId: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  dedupeKey: string;
}) {
  try {
    await prisma.alertNotification.upsert({
      where: { dedupeKey: params.dedupeKey },
      update: {},
      create: {
        channelId: params.channelId,
        type: params.type,
        severity: params.severity,
        title: params.title,
        message: params.message,
        dedupeKey: params.dedupeKey,
      },
    });
  } catch {
    // Ignore race-condition duplicate key errors
  }
}

export async function syncChannelById(channelId: string) {
  const startedAt = Date.now();
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel) throw new Error('Channel not found');

  let newVideos = 0;
  let videosFound = 0;

  try {
    const [metaResult, rssResult] = await Promise.allSettled([
      resolveYouTubeChannel(channel.handle || channel.youtubeChannelId),
      fetchChannelRssVideos(channel.youtubeChannelId),
    ]);

    const meta = metaResult.status === 'fulfilled' ? metaResult.value : null;
    const rssVideos = rssResult.status === 'fulfilled' ? rssResult.value : [];

    if (!meta && rssResult.status === 'rejected') {
      throw new Error(rssResult.reason?.message || 'Unable to reach YouTube');
    }

    videosFound = rssVideos.length;

    for (const v of rssVideos) {
      const uploadDateLocal = getLocalDateString(v.publishedAt, channel.timezone);
      const existing = await prisma.video.findUnique({
        where: { youtubeVideoId: v.youtubeVideoId },
        select: { id: true },
      });

      await prisma.video.upsert({
        where: { youtubeVideoId: v.youtubeVideoId },
        update: {
          title: v.title,
          url: v.url,
          thumbnailUrl: v.thumbnailUrl,
          viewCount: v.viewCount,
          likeCount: v.likeCount,
          isShort: v.isShort,
          uploadDateLocal,
        },
        create: {
          youtubeVideoId: v.youtubeVideoId,
          channelId: channel.id,
          title: v.title,
          url: v.url,
          thumbnailUrl: v.thumbnailUrl,
          publishedAt: v.publishedAt,
          uploadDateLocal,
          viewCount: v.viewCount,
          likeCount: v.likeCount,
          isShort: v.isShort,
        },
      });

      if (!existing) newVideos += 1;
    }

    const todayLocal = getLocalDateString(new Date(), channel.timezone);
    const todayUploads = await prisma.video.count({
      where: { channelId: channel.id, uploadDateLocal: todayLocal },
    });

    const updatedChannel = await prisma.channel.update({
      where: { id: channel.id },
      data: {
        title: meta?.title ?? channel.title,
        handle: meta?.handle ?? channel.handle,
        avatarUrl: meta?.avatarUrl ?? channel.avatarUrl,
        subscriberCount: meta?.subscriberCount ?? channel.subscriberCount,
        subscriberText: meta?.subscriberText ?? channel.subscriberText,
        totalViews: meta?.totalViews ?? channel.totalViews,
        videoCount: meta?.videoCount || channel.videoCount,
        syncStatus: 'LIVE_SYNC',
        lastSyncedAt: new Date(),
        lastSyncError: null,
      },
    });

    await prisma.dailySnapshot.upsert({
      where: {
        channelId_date: {
          channelId: channel.id,
          date: todayLocal,
        },
      },
      update: {
        uploadsCount: todayUploads,
        targetCount: channel.dailyUploadTarget,
        subscriberCount: updatedChannel.subscriberCount,
        totalViews: updatedChannel.totalViews,
      },
      create: {
        channelId: channel.id,
        date: todayLocal,
        uploadsCount: todayUploads,
        targetCount: channel.dailyUploadTarget,
        subscriberCount: updatedChannel.subscriberCount,
        totalViews: updatedChannel.totalViews,
      },
    });

    await evaluateChannelAlert(updatedChannel, todayUploads, todayLocal);

    await prisma.syncLog.create({
      data: {
        channelId: channel.id,
        status: 'SUCCESS',
        videosFound,
        newVideos,
        durationMs: Date.now() - startedAt,
      },
    });

    return {
      channelId: channel.id,
      title: updatedChannel.title,
      videosFound,
      newVideos,
      todayUploads,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown sync error';
    await prisma.channel.update({
      where: { id: channel.id },
      data: {
        syncStatus: 'ERROR',
        lastSyncError: message,
      },
    });
    await prisma.syncLog.create({
      data: {
        channelId: channel.id,
        status: 'FAILED',
        videosFound,
        newVideos,
        durationMs: Date.now() - startedAt,
        errorMessage: message,
      },
    });
    throw err;
  }
}

async function evaluateChannelAlert(
  channel: {
    id: string;
    title: string;
    dailyUploadTarget: number;
    targetUploadTime: string;
    timezone: string;
  },
  todayUploads: number,
  todayLocal: string
) {
  if (todayUploads >= channel.dailyUploadTarget) {
    await createDedupedAlert({
      channelId: channel.id,
      type: 'UPLOAD_COMPLETED',
      severity: 'SUCCESS',
      title: `Daily Target Met: ${channel.title}`,
      message: `${todayUploads}/${channel.dailyUploadTarget} uploads completed for ${todayLocal}.`,
      dedupeKey: `${channel.id}:${todayLocal}:COMPLETED:${channel.dailyUploadTarget}`,
    });
    return;
  }

  const countdown = computeTargetCountdown(
    channel.targetUploadTime,
    todayUploads,
    channel.dailyUploadTarget,
    channel.timezone
  );

  if (countdown.isPartialDone) {
    await createDedupedAlert({
      channelId: channel.id,
      type: 'WINDOW_PARTIAL',
      severity: 'INFO',
      title: `Uploaded in Window: ${channel.title}`,
      message: `${todayUploads}/${channel.dailyUploadTarget} uploaded in today's 02:00–${channel.targetUploadTime} window. Next window starts at 02:00.`,
      dedupeKey: `${channel.id}:${todayLocal}:PARTIAL:${todayUploads}`,
    });
  } else if (countdown.isOverdue) {
    await createDedupedAlert({
      channelId: channel.id,
      type: 'TARGET_OVERDUE',
      severity: 'CRITICAL',
      title: `Upload Overdue: ${channel.title}`,
      message: `${todayUploads}/${channel.dailyUploadTarget} uploaded. Window (02:00–${channel.targetUploadTime}) has passed (${countdown.label}).`,
      dedupeKey: `${channel.id}:${todayLocal}:OVERDUE`,
    });
  } else if (countdown.isApproaching) {
    await createDedupedAlert({
      channelId: channel.id,
      type: 'TARGET_APPROACHING',
      severity: 'WARNING',
      title: `Upload Deadline Approaching: ${channel.title}`,
      message: `${channel.dailyUploadTarget - todayUploads} upload(s) remaining before ${channel.targetUploadTime} (${countdown.label}).`,
      dedupeKey: `${channel.id}:${todayLocal}:APPROACHING`,
    });
  }
}

export async function syncAllActiveChannels() {
  const channels = await prisma.channel.findMany({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
  });

  const results: Array<{ channelId: string; ok: boolean; error?: string }> = [];
  const batchSize = 5;

  for (let i = 0; i < channels.length; i += batchSize) {
    const batch = channels.slice(i, i + batchSize);
    const settled = await Promise.allSettled(batch.map((c) => syncChannelById(c.id)));
    settled.forEach((res, idx) => {
      const ch = batch[idx];
      if (res.status === 'fulfilled') {
        results.push({ channelId: ch.id, ok: true });
      } else {
        results.push({
          channelId: ch.id,
          ok: false,
          error: res.reason?.message || 'Sync failed',
        });
      }
    });
  }

  return results;
}
