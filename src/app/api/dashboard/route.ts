import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getLocalDateString } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const channels = await prisma.channel.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      include: {
        videos: {
          orderBy: { publishedAt: 'desc' },
          take: 5,
        },
      },
    });

    const todayByChannel: Record<string, number> = {};
    let totalTodayUploads = 0;
    let totalDailyTarget = 0;
    let totalSubscribers = 0;
    let totalViews = 0;
    let lastSyncedAt: Date | null = null;

    for (const ch of channels) {
      const todayLocal = getLocalDateString(new Date(), ch.timezone);
      const count = await prisma.video.count({
        where: { channelId: ch.id, uploadDateLocal: todayLocal },
      });
      todayByChannel[ch.id] = count;
      totalTodayUploads += count;
      totalDailyTarget += ch.dailyUploadTarget;
      totalSubscribers += ch.subscriberCount ?? 0;
      totalViews += ch.totalViews ?? 0;
      if (ch.lastSyncedAt && (!lastSyncedAt || ch.lastSyncedAt > lastSyncedAt)) {
        lastSyncedAt = ch.lastSyncedAt;
      }
    }

    const totalTrackedVideos = await prisma.video.count();

    // Build last 7 days upload chart
    const days: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(getLocalDateString(d, 'Asia/Kolkata'));
    }

    const recentVideosForChart = await prisma.video.findMany({
      where: { uploadDateLocal: { in: days } },
      select: { uploadDateLocal: true, channelId: true, viewCount: true },
    });

    const weeklyChart = days.map((date) => {
      const dayVideos = recentVideosForChart.filter((v) => v.uploadDateLocal === date);
      const label = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        timeZone: 'UTC',
      });
      return {
        date,
        day: label.toUpperCase(),
        uploads: dayVideos.length,
        views: dayVideos.reduce((acc, v) => acc + (v.viewCount || 0), 0),
      };
    });

    const recentVideos = await prisma.video.findMany({
      orderBy: { publishedAt: 'desc' },
      take: 15,
      include: {
        channel: {
          select: { id: true, title: true, handle: true, avatarUrl: true, timezone: true },
        },
      },
    });

    const alerts = await prisma.alertNotification.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        channel: { select: { id: true, title: true } },
      },
    });

    const syncLogs = await prisma.syncLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        channel: { select: { title: true } },
      },
    });

    const settingsRows = await prisma.appSetting.findMany();
    const settingsMap = Object.fromEntries(settingsRows.map((s) => [s.key, s.value]));

    return NextResponse.json({
      kpis: {
        totalChannels: channels.length,
        totalSubscribers,
        totalViews,
        totalTrackedVideos,
        totalTodayUploads,
        totalDailyTarget,
        remainingUploads: Math.max(0, totalDailyTarget - totalTodayUploads),
        progressPercent:
          totalDailyTarget > 0
            ? Math.min(100, Math.round((totalTodayUploads / totalDailyTarget) * 100))
            : 100,
        lastSyncedAt: lastSyncedAt?.toISOString() ?? null,
      },
      channels: channels.map((ch) => ({
        ...ch,
        todayUploads: todayByChannel[ch.id] ?? 0,
        latestVideo: ch.videos[0] ?? null,
      })),
      weeklyChart,
      recentVideos,
      alerts,
      unreadAlertsCount: alerts.filter((a) => !a.isRead).length,
      syncLogs,
      settings: {
        autoSyncIntervalMinutes: Number(settingsMap.autoSyncIntervalMinutes || 30),
        defaultTimezone: settingsMap.defaultTimezone || 'Asia/Kolkata',
        soundAlertsEnabled: settingsMap.soundAlertsEnabled !== 'false',
        browserNotificationsEnabled: settingsMap.browserNotificationsEnabled === 'true',
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load dashboard telemetry' },
      { status: 500 }
    );
  }
}
