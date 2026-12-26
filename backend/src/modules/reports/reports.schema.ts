import { z } from 'zod';
import { DateOut, Id, isoMonth, Money, rangeQuery } from '../../lib/schemas.js';
import { Budget } from '../budgets/budgets.schema.js';

const Percent = z.number().nullable();

export const Totals = z.object({
  income: Money,
  expenses: Money,
  net: Money,
  savingsRate: Percent.meta({ description: 'Net as a percentage of income. Null without income.' }),
  transactionCount: z.number(),
});

export const CategoryTotal = z.object({
  id: Id,
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  amount: Money,
  share: z.number(),
  count: z.number(),
  previousAmount: Money,
  change: Percent,
});

export const MonthTotal = z.object({ month: isoMonth, income: Money, expenses: Money, net: Money, savingsRate: Percent });

export const Changes = z.object({ income: Percent, expenses: Percent, net: Percent });

export const Report = z.object({
  from: DateOut,
  to: DateOut,
  currency: z.string(),
  totals: Totals.extend({
    averageDailySpending: Money,
    movedToSavings: Money.meta({ description: 'Deposits into goals minus withdrawals. Not part of expenses.' }),
  }),
  previous: z.object({ from: DateOut, to: DateOut, totals: Totals }),
  changes: Changes.meta({ description: 'Percent change from the previous period. Null when it had nothing to compare with.' }),
  expenseCategories: z.array(CategoryTotal),
  incomeCategories: z.array(CategoryTotal),
  months: z.array(MonthTotal).meta({ description: 'Every month in the range, or the last six when the range is shorter than that' }),
  budgets: z.array(Budget),
  largestExpenses: z.array(z.object({ id: Id, title: z.string(), amount: Money, date: DateOut, category: z.string() })),
});

export const monthlyQuery = z.object({ month: isoMonth });
export const annualQuery = z.object({ year: z.coerce.number().int().min(1970).max(2099) });
export const customQuery = rangeQuery;
export const exportQuery = rangeQuery.and(z.object({ format: z.enum(['pdf', 'csv']) }));
