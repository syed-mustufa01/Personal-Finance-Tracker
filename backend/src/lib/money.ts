import type { Currency } from '../generated/prisma/enums.js';
import { Prisma } from './prisma.js';

export const Decimal = Prisma.Decimal;
export type Decimal = Prisma.Decimal;
type Numeric = Prisma.Decimal | string | number | null | undefined;

export const dec = (value: Numeric) => new Decimal(value ?? 0);
/** Money leaves the API as text with two decimals, never as a float. */
export const money = (value: Numeric) => dec(value).toFixed(2);
export const sum = (values: Numeric[]) => values.reduce<Decimal>((total, v) => total.plus(dec(v)), dec(0));

/** `part` as a percentage of `whole`, to one decimal. Null when there is no whole to compare with. */
export function percentOf(part: Numeric, whole: Numeric): number | null {
  const base = dec(whole);
  return base.isZero() ? null : dec(part).div(base).times(100).toDecimalPlaces(1).toNumber();
}

/** Change from `before` to `now` in percent. Null when `before` is zero. */
export const percentChange = (now: Numeric, before: Numeric) => {
  const base = dec(before);
  return base.isZero() ? null : dec(now).minus(base).div(base.abs()).times(100).toDecimalPlaces(1).toNumber();
};

export const formatMoney = (value: Numeric, currency: Currency) =>
  `${currency} ${dec(value).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
