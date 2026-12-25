import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { updateChannelSchema } from '@/validators/channel';
import { getLocalDateString } from '@/lib/utils';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const channel = await prisma.channel.findUnique({
      where: { id: params.id },
      include: {
        videos: {
          orderBy: { publishedAt: 'desc' },
          take: 50,
        },
        dailySnapshots: {
          orderBy: { date: 'desc' },
          take: 14,
        },
        syncLogs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    });

    if (!channel) {
      return NextResponse.json({ error: 'Channel not found' }, { status: 404 });
    }

    const todayLocal = getLocalDateString(new Date(), channel.timezone);
    const todayUploads = await prisma.video.count({
      where: { channelId: channel.id, uploadDateLocal: todayLocal },
    });

    return NextResponse.json({
      channel: {
        ...channel,
        todayUploads,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load channel' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const parsed = updateChannelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid update data' },
        { status: 400 }
      );
    }

    const updated = await prisma.channel.update({
      where: { id: params.id },
      data: parsed.data,
    });

    return NextResponse.json({ channel: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update channel' },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await prisma.channel.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to delete channel' },
      { status: 500 }
    );
  }
}
