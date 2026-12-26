import type { RecurrenceFrequency } from '../generated/prisma/enums.js';

/**
 * Calendar dates travel through the app as 'YYYY-MM-DD' text, because a
 * purchase on the 5th is on the 5th in every time zone. A Date (at midnight
 * UTC) is used only at the edge, where Prisma needs one.
 */
export type IsoDate = string;

const DAY = 86_400_000;

export const toDb = (iso: IsoDate) => new Date(`${iso}T00:00:00.000Z`);
export const fromDb = (date: Date): IsoDate => date.toISOString().slice(0, 10);

export const todayIn = (timezone: string, now = new Date()): IsoDate =>
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export const addDays = (iso: IsoDate, days: number) => fromDb(new Date(toDb(iso).getTime() + days * DAY));
export const daysBetween = (from: IsoDate, to: IsoDate) => Math.round((toDb(to).getTime() - toDb(from).getTime()) / DAY);

const parts = (iso: IsoDate) => iso.split('-').map(Number) as [number, number, number];

/** Moves by whole months and keeps the day, or uses the month's last day if it is shorter. */
export function addMonths(iso: IsoDate, months: number): IsoDate {
  const [year, month, day] = parts(iso);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return fromDb(new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))));
}

export const monthStart = (iso: IsoDate) => `${iso.slice(0, 7)}-01`;
export const monthEnd = (iso: IsoDate) => addDays(addMonths(monthStart(iso), 1), -1);
export const monthKey = (iso: IsoDate) => iso.slice(0, 7);

/** Number of calendar months touched by the range. */
export function monthsSpanned(from: IsoDate, to: IsoDate) {
  const [y1, m1] = parts(from);
  const [y2, m2] = parts(to);
  return (y2 - y1) * 12 + (m2 - m1) + 1;
}

export const listMonths = (from: IsoDate, to: IsoDate) =>
  Array.from({ length: monthsSpanned(from, to) }, (_, i) => monthKey(addMonths(monthStart(from), i)));

/**
 * The period to compare a range with. A range that starts on the 1st is moved
 * back by whole months, so 1 to 15 March is compared with 1 to 15 February.
 * Any other range is compared with the same number of days just before it.
 */
export function previousPeriod(from: IsoDate, to: IsoDate) {
  if (from === monthStart(from)) {
    const months = monthsSpanned(from, to);
    const shifted = addMonths(to, -months);
    return { from: addMonths(from, -months), to: to === monthEnd(to) ? monthEnd(shifted) : shifted };
  }
  const length = daysBetween(from, to) + 1;
  return { from: addDays(from, -length), to: addDays(from, -1) };
}

/** The due date `steps` steps after the start. Counted from the start, so 31 Jan gives 28 Feb and then 31 Mar. */
export function occurrence(start: IsoDate, frequency: RecurrenceFrequency, steps: number): IsoDate {
  switch (frequency) {
    case 'DAILY':
      return addDays(start, steps);
    case 'WEEKLY':
      return addDays(start, steps * 7);
    case 'BIWEEKLY':
      return addDays(start, steps * 14);
    case 'MONTHLY':
      return addMonths(start, steps);
    case 'QUARTERLY':
      return addMonths(start, steps * 3);
    case 'YEARLY':
      return addMonths(start, steps * 12);
  }
}

export const monthName = (key: string) =>
  new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(toDb(`${key.slice(0, 7)}-01`));
