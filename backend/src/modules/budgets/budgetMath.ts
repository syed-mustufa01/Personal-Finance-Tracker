import { dec, type Decimal, money } from '../../lib/money.js';

export const WARNING_PERCENT = 80;
export type BudgetStatus = 'ON_TRACK' | 'WARNING' | 'EXCEEDED';

/** Decided on exact amounts, not on a rounded percentage: 79.96% is not yet a warning. */
export function budgetStatus(spent: Decimal, limit: Decimal): BudgetStatus {
  if (spent.gt(limit)) return 'EXCEEDED';
  return spent.times(100).gte(limit.times(WARNING_PERCENT)) ? 'WARNING' : 'ON_TRACK';
}

export function budgetProgress(limitValue: Decimal | string, spentValue: Decimal | string | undefined) {
  const limit = dec(limitValue);
  const spent = dec(spentValue);
  return {
    limit: money(limit),
    spent: money(spent),
    remaining: money(limit.minus(spent)),
    percentUsed: spent.div(limit).times(100).toDecimalPlaces(1).toNumber(),
    status: budgetStatus(spent, limit),
  };
}
