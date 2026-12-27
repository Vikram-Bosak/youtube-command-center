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

export const UPLOAD_WINDOW_START = '02:00'; // 02:00 AM IST
export const UPLOAD_WINDOW_END = '07:00'; // 07:00 AM IST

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
    istTime24: '06:30',
    istLabel: '06:30 AM IST',
    estLabel: '08:00 PM EST',
    note: 'Final USA Slot (within 2–7 AM)',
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
  status: 'MET' | 'UPCOMING' | 'OPEN' | 'PARTIAL' | 'OVERDUE';
  isOverdue: boolean;
  isApproaching: boolean;
  isWindowOpen: boolean;
  isPartialDone: boolean;
  secondsRemaining: number;
}

function parseTimeToSeconds(hhmm: string, fallbackH: number, fallbackM = 0): number {
  const parts = (hhmm || '').split(':').map(Number);
  const h = Number.isFinite(parts[0]) && parts[0] >= 0 && parts[0] < 24 ? parts[0] : fallbackH;
  const m = Number.isFinite(parts[1]) && parts[1] >= 0 && parts[1] < 60 ? parts[1] : fallbackM;
  return h * 3600 + m * 60;
}

/**
 * Computes countdown against the channel's USA upload window (default 02:00–07:00 AM IST).
 * - Never shows overdue before the window ends (targetUploadTime).
 * - After the window closes:
 *   - If target met -> TARGET MET (green)
 *   - If some videos were uploaded during the window (0 < todayUploads < dailyTarget) -> PARTIAL / NEXT window (amber, not red overdue)
 *   - If 0 videos were uploaded -> OVERDUE
 */
export function computeTargetCountdown(
  targetUploadTime: string,
  todayUploads: number,
  dailyTarget: number,
  timeZone = 'Asia/Kolkata',
  windowStart = UPLOAD_WINDOW_START,
  nowInput?: Date
): TargetCountdown {
  if (todayUploads >= dailyTarget) {
    return {
      label: 'TARGET MET',
      status: 'MET',
      isOverdue: false,
      isApproaching: false,
      isWindowOpen: false,
      isPartialDone: false,
      secondsRemaining: 0,
    };
  }

  const now = nowInput || new Date();
  const localNowStr = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const [rawH, rawM, rawS] = localNowStr.split(':').map(Number);
  const nowH = rawH % 24;
  const nowSeconds = nowH * 3600 + (rawM || 0) * 60 + (rawS || 0);

  const targetSeconds = parseTimeToSeconds(targetUploadTime || UPLOAD_WINDOW_END, 7, 0);
  const windowStartSeconds = parseTimeToSeconds(windowStart, 2, 0);
  const hasValidWindow = targetSeconds > windowStartSeconds;

  // Before the night upload window opens (e.g., 00:00–01:59 AM IST)
  if (hasValidWindow && nowSeconds < windowStartSeconds) {
    const untilOpen = windowStartSeconds - nowSeconds;
    const h = Math.floor(untilOpen / 3600);
    const m = Math.floor((untilOpen % 3600) / 60);
    const s = untilOpen % 60;
    return {
      label: `OPENS ${windowStart} • ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
      status: 'UPCOMING',
      isOverdue: false,
      isApproaching: false,
      isWindowOpen: false,
      isPartialDone: false,
      secondsRemaining: targetSeconds - nowSeconds,
    };
  }

  const diff = targetSeconds - nowSeconds;

  // After the upload window deadline (e.g., after 07:00 AM IST)
  if (diff <= 0) {
    if (todayUploads > 0) {
      const nextStartSec = (86400 - nowSeconds) + (hasValidWindow ? windowStartSeconds : 0);
      const nh = Math.floor(nextStartSec / 3600);
      const nm = Math.floor((nextStartSec % 3600) / 60);
      return {
        label: `${todayUploads}/${dailyTarget} DONE • NEXT ${String(nh).padStart(2, '0')}h ${String(nm).padStart(2, '0')}m`,
        status: 'PARTIAL',
        isOverdue: false,
        isApproaching: false,
        isWindowOpen: false,
        isPartialDone: true,
        secondsRemaining: nextStartSec,
      };
    }

    const overdueSec = Math.abs(diff);
    const h = Math.floor(overdueSec / 3600);
    const m = Math.floor((overdueSec % 3600) / 60);
    return {
      label: `OVERDUE +${h}h ${m}m`,
      status: 'OVERDUE',
      isOverdue: true,
      isApproaching: false,
      isWindowOpen: false,
      isPartialDone: false,
      secondsRemaining: diff,
    };
  }

  // Inside the live upload window (e.g., 02:00–07:00 AM IST)
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return {
    label: `LIVE • ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`,
    status: 'OPEN',
    isOverdue: false,
    isApproaching: diff <= 3600, // within 1 hour of closing
    isWindowOpen: true,
    isPartialDone: false,
    secondsRemaining: diff,
  };
}
