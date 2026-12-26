import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCompactNumber(num: number | null | undefined): string {
  if (num === null || num === undefined || Number.isNaN(num)) return '—';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2).replace(/\.00$/, '')}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return num.toLocaleString('en-US');
}

export function parseCompactNumber(text: string | null | undefined): number | null {
  if (!text) return null;
  const cleaned = text.replace(/,/g, '').trim();
  const match = cleaned.match(/([\d.]+)\s*(thousand|million|billion|[KMB])?/i);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (Number.isNaN(value)) return null;
  const suffix = (match[2] || '').toUpperCase();
  if (suffix === 'B' || suffix === 'BILLION') return Math.round(value * 1_000_000_000);
  if (suffix === 'M' || suffix === 'MILLION') return Math.round(value * 1_000_000);
  if (suffix === 'K' || suffix === 'THOUSAND') return Math.round(value * 1_000);
  return Math.round(value);
}

/**
 * Returns YYYY-MM-DD in the specified IANA timezone (defaults to Asia/Kolkata).
 */
export function getLocalDateString(date: Date = new Date(), timeZone = 'Asia/Kolkata'): string {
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

export function formatLocalTime(date: Date | string, timeZone = 'Asia/Kolkata'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(d);
  } catch {
    return d.toISOString().slice(11, 16);
  }
}

export interface UsaUploadSlot {
  slot: number;
  istTime24: string;
  istLabel: string;
  estLabel: string;
  note: string;
}

export const USA_UPLOAD_SLOTS: UsaUploadSlot[] = [
  {
    slot: 1,
    istTime24: '02:30',
    istLabel: '02:30 AM IST',
    estLabel: '04:00 PM EST',
    note: 'Peak Views Slot (25.2L avg)',
  },
  {
    slot: 2,
    istTime24: '03:15',
    istLabel: '03:15 AM IST',
    estLabel: '04:45 PM EST',
    note: 'Early Evening USA',
  },
  {
    slot: 3,
    istTime24: '04:00',
    istLabel: '04:00 AM IST',
    estLabel: '05:30 PM EST',
    note: 'Core Channel Time (24.2L)',
  },
  {
    slot: 4,
    istTime24: '04:50',
    istLabel: '04:50 AM IST',
    estLabel: '06:20 PM EST',
    note: 'USA Evening Peak (12.8L)',
  },
  {
    slot: 5,
    istTime24: '07:30',
    istLabel: '07:30 AM IST',
    estLabel: '09:00 PM EST',
    note: 'Bonus Slot (Sat AM IST / Fri PM EST)',
  },
];

export function getSlotCountdownLabel(istTime24: string): { label: string; isNext: boolean; passed: boolean } {
  const now = new Date();
  const istNowStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);
  const [nowH, nowM, nowS] = istNowStr.split(':').map(Number);
  const [slotH, slotM] = istTime24.split(':').map(Number);
  const nowSec = nowH * 3600 + nowM * 60 + nowS;
  const slotSec = slotH * 3600 + slotM * 60;
  let diff = slotSec - nowSec;
  const passedToday = diff < 0;
  if (diff < 0) diff += 86400; // countdown to next day's slot
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  return {
    label: `in ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`,
    isNext: diff <= 7200,
    passed: passedToday,
  };
}

export function formatIstAndEstHour(istHour24: number): { ist: string; est: string } {
  const format12 = (totalMinutes: number) => {
    const h24 = Math.floor(totalMinutes / 60) % 24;
    const m = totalMinutes % 60;
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  };

  const istMins = (istHour24 % 24) * 60;
  // IST (UTC+5:30) is 10h 30m (630 mins) ahead of EST (UTC-5:00)
  const estMins = (istMins - 630 + 1440) % 1440;

  return {
    ist: `${format12(istMins)} IST`,
    est: `${format12(estMins)} EST`,
  };
}

export interface TargetCountdown {
  label: string;
  isOverdue: boolean;
  isApproaching: boolean;
  secondsRemaining: number;
}

/**
 * Computes countdown to today's targetUploadTime (HH:mm) in the channel's timezone.
 */
export function computeTargetCountdown(
  targetUploadTime: string,
  todayUploads: number,
  dailyTarget: number,
  timeZone = 'Asia/Kolkata'
): TargetCountdown {
  if (todayUploads >= dailyTarget) {
    return {
      label: 'TARGET MET',
      isOverdue: false,
      isApproaching: false,
      secondsRemaining: 0,
    };
  }

  const now = new Date();
  const localNowStr = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const [nowH, nowM, nowS] = localNowStr.split(':').map(Number);
  const [targetH, targetM] = (targetUploadTime || '18:00').split(':').map(Number);

  const nowSeconds = nowH * 3600 + nowM * 60 + nowS;
  const targetSeconds = (targetH || 18) * 3600 + (targetM || 0) * 60;
  const diff = targetSeconds - nowSeconds;

  if (diff <= 0) {
    const overdueSec = Math.abs(diff);
    const h = Math.floor(overdueSec / 3600);
    const m = Math.floor((overdueSec % 3600) / 60);
    return {
      label: `OVERDUE +${h}h ${m}m`,
      isOverdue: true,
      isApproaching: false,
      secondsRemaining: diff,
    };
  }

  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return {
    label: `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
    isOverdue: false,
    isApproaching: diff <= 3600, // within 1 hour
    secondsRemaining: diff,
  };
}
