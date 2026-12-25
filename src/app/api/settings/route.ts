import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { updateSettingsSchema } from '@/validators/channel';

export const dynamic = 'force-dynamic';

export async function GET() {
  const rows = await prisma.appSetting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return NextResponse.json({
    autoSyncIntervalMinutes: Number(map.autoSyncIntervalMinutes || 30),
    defaultTimezone: map.defaultTimezone || 'Asia/Kolkata',
    soundAlertsEnabled: map.soundAlertsEnabled !== 'false',
    browserNotificationsEnabled: map.browserNotificationsEnabled === 'true',
  });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const parsed = updateSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid settings' },
      { status: 400 }
    );
  }

  const entries = Object.entries(parsed.data).filter(([, v]) => v !== undefined);
  await Promise.all(
    entries.map(([key, val]) =>
      prisma.appSetting.upsert({
        where: { key },
        update: { value: String(val) },
        create: { key, value: String(val) },
      })
    )
  );

  return NextResponse.json({ ok: true });
}
