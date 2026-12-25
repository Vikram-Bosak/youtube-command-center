import { NextRequest, NextResponse } from 'next/server';
import { syncAllActiveChannels, syncChannelById } from '@/services/sync-service';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.channelId && typeof body.channelId === 'string') {
      const result = await syncChannelById(body.channelId);
      return NextResponse.json({ synced: [result] });
    }
    const results = await syncAllActiveChannels();
    return NextResponse.json({ synced: results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Sync failed' },
      { status: 500 }
    );
  }
}
