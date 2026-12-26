import type { Currency, Money } from './types';

export const CURRENCIES: Record<Currency, string> = {
  USD: 'US dollar',
  PKR: 'Pakistani rupee',
  GBP: 'British pound',
  EUR: 'Euro',
  CAD: 'Canadian dollar',
  AED: 'UAE dirham',
  INR: 'Indian rupee',
};

/** Indian rupees are usually grouped in lakhs and crores. */
const LOCALES: Partial<Record<Currency, string>> = { INR: 'en-IN' };
const cache = new Map<string, Intl.NumberFormat>();

function formatter(currency: Currency, style: 'full' | 'compact') {
  const key = `${currency}-${style}`;
  let found = cache.get(key);
  if (!found) {
    found = new Intl.NumberFormat(LOCALES[currency] ?? 'en-US', {
      style: 'currency',
      currency,
      currencyDisplay: 'narrowSymbol',
      ...(style === 'compact'
        ? { notation: 'compact', maximumFractionDigits: 1, minimumFractionDigits: 0 }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    });
    cache.set(key, found);
  }
  return found;
}

export const toNumber = (value: Money) => Number(value);
/** Amounts have at most 14 digits, so they fit a JavaScript number exactly to the cent for display. */
export const formatMoney = (value: Money | number, currency: Currency) => formatter(currency, 'full').format(Number(value));
export const formatCompact = (value: number, currency: Currency) => formatter(currency, 'compact').format(value);
export const currencySymbol = (currency: Currency) =>
  formatter(currency, 'full').formatToParts(0).find((p) => p.type === 'currency')?.value ?? currency;

/** Accepts what people type, such as "1,250.5", and returns what the API expects. */
export const cleanAmount = (value: string) => value.replace(/[,\s]/g, '');

export const formatPercent = (value: number | null, digits = 1) => (value === null ? '–' : `${value.toFixed(digits).replace(/\.0$/, '')}%`);

/** Round axis steps from zero (500, 1,000, 1,500), instead of splitting the highest value evenly. */
export function axisTicks(values: number[], steps = 4): number[] {
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  if (min === max) return [0];
  const rough = (max - min) / steps;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? rough;
  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}
