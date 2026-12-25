import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { createChannelSchema } from '@/validators/channel';
import { resolveYouTubeChannel } from '@/lib/youtube-scraper';
import { syncChannelById } from '@/services/sync-service';
import { getLocalDateString } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const channels = await prisma.channel.findMany({
      orderBy: { createdAt: 'asc' },
      include: {
        videos: {
          orderBy: { publishedAt: 'desc' },
          take: 1,
        },
      },
    });

    const enriched = await Promise.all(
      channels.map(async (ch) => {
        const todayLocal = getLocalDateString(new Date(), ch.timezone);
        const todayUploads = await prisma.video.count({
          where: { channelId: ch.id, uploadDateLocal: todayLocal },
        });
        return {
          ...ch,
          todayUploads,
          latestVideo: ch.videos[0] ?? null,
        };
      })
    );

    return NextResponse.json({ channels: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load channels' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createChannelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid channel payload' },
        { status: 400 }
      );
    }

    const { input, nicheTag, dailyUploadTarget, targetUploadTime, timezone } = parsed.data;
    const meta = await resolveYouTubeChannel(input);

    const existing = await prisma.channel.findUnique({
      where: { youtubeChannelId: meta.youtubeChannelId },
    });

    if (existing) {
      return NextResponse.json(
        { error: `Channel "${existing.title}" is already connected.` },
        { status: 409 }
      );
    }

    const channel = await prisma.channel.create({
      data: {
        youtubeChannelId: meta.youtubeChannelId,
        handle: meta.handle,
        title: meta.title,
        avatarUrl: meta.avatarUrl,
        nicheTag,
        subscriberCount: meta.subscriberCount,
        subscriberText: meta.subscriberText,
        totalViews: meta.totalViews,
        videoCount: meta.videoCount,
        dailyUploadTarget,
        targetUploadTime,
        timezone,
        syncStatus: 'PENDING',
      },
    });

    // Run initial RSS + metadata sync immediately
    try {
      await syncChannelById(channel.id);
    } catch {
      // Non-fatal: channel is saved and sync error is recorded
    }

    const refreshed = await prisma.channel.findUnique({ where: { id: channel.id } });
    return NextResponse.json({ channel: refreshed }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to add channel' },
      { status: 500 }
    );
  }
}
