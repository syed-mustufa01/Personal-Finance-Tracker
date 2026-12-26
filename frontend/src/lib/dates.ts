import type { DateFormat, IsoDate } from './types';

const utc = (iso: IsoDate) => new Date(`${iso.length === 7 ? `${iso}-01` : iso}T00:00:00Z`);
const toIso = (date: Date) => date.toISOString().slice(0, 10);

/** Today's date where the user is, according to their settings and not to this device. */
export const todayIn = (timezone: string): IsoDate =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function addDays(iso: IsoDate, days: number) {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** Moves a month such as 2026-03 by whole months. */
export function shiftMonth(month: string, by: number) {
  const date = utc(month);
  date.setUTCMonth(date.getUTCMonth() + by);
  return toIso(date).slice(0, 7);
}

export const monthEnd = (month: string) => addDays(`${shiftMonth(month.slice(0, 7), 1)}-01`, -1);

export function formatDate(iso: IsoDate, format: DateFormat = 'DMY_TEXT') {
  const [y, m, d] = iso.slice(0, 10).split('-');
  switch (format) {
    case 'DMY_SLASH':
      return `${d}/${m}/${y}`;
    case 'MDY_SLASH':
      return `${m}/${d}/${y}`;
    case 'YMD_DASH':
      return `${y}-${m}-${d}`;
    case 'DMY_TEXT':
      return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utc(iso.slice(0, 10)));
  }
}

const inUtc = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en', { ...options, timeZone: 'UTC' });
  return (iso: IsoDate) => formatter.format(utc(iso));
};
export const monthLabel = inUtc({ month: 'long', year: 'numeric' });
export const shortMonth = inUtc({ month: 'short' });
export const dayAndMonth = inUtc({ day: 'numeric', month: 'short' });

export interface Range {
  from: IsoDate;
  to: IsoDate;
}
export type RangePreset = 'this-month' | 'last-month' | 'last-3-months' | 'last-6-months' | 'this-year';
export const RANGE_LABELS: Record<RangePreset, string> = {
  'this-month': 'This month',
  'last-month': 'Last month',
  'last-3-months': 'Last 3 months',
  'last-6-months': 'Last 6 months',
  'this-year': 'This year',
};

export function presetRange(preset: RangePreset, today: IsoDate): Range {
  const month = today.slice(0, 7);
  switch (preset) {
    case 'this-month':
      return { from: `${month}-01`, to: today };
    case 'last-month':
      return { from: `${shiftMonth(month, -1)}-01`, to: monthEnd(shiftMonth(month, -1)) };
    case 'last-3-months':
      return { from: `${shiftMonth(month, -2)}-01`, to: today };
    case 'last-6-months':
      return { from: `${shiftMonth(month, -5)}-01`, to: today };
    case 'this-year':
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
  }
}

export function timeAgo(timestamp: string, now = Date.now()) {
  const minutes = Math.round((now - Date.parse(timestamp)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return formatDate(timestamp);
}
