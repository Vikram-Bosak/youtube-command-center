import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  const alerts = await prisma.alertNotification.findMany({
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { channel: { select: { id: true, title: true } } },
  });
  return NextResponse.json({ alerts });
}

export async function PATCH(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  if (body?.id && typeof body.id === 'string') {
    await prisma.alertNotification.update({
      where: { id: body.id },
      data: { isRead: true },
    });
  } else {
    await prisma.alertNotification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
  }
  return NextResponse.json({ ok: true });
}
