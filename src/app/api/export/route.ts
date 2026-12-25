import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET() {
  const videos = await prisma.video.findMany({
    orderBy: { publishedAt: 'desc' },
    include: {
      channel: {
        select: { title: true, handle: true, youtubeChannelId: true, dailyUploadTarget: true },
      },
    },
  });

  const headers = [
    'Channel',
    'Handle',
    'Channel ID',
    'Daily Target',
    'Upload Date (Local)',
    'Published UTC',
    'Video Title',
    'Video URL',
    'Views',
    'Likes',
    'Short?',
  ];

  const rows = videos.map((v) =>
    [
      v.channel.title,
      v.channel.handle || '',
      v.channel.youtubeChannelId,
      v.channel.dailyUploadTarget,
      v.uploadDateLocal,
      v.publishedAt.toISOString(),
      v.title,
      v.url,
      v.viewCount,
      v.likeCount,
      v.isShort ? 'Yes' : 'No',
    ]
      .map(csvEscape)
      .join(',')
  );

  const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="youtube-command-center-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
