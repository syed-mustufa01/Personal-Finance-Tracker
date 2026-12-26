import { addMonths, type IsoDate, listMonths, monthEnd, monthStart, toDb } from '../../lib/dates.js';
import { dec, money, percentChange, percentOf } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';

/*
 * Reports read income and spending from the transactions table alone.
 * Transfers and savings live in tables of their own, so they cannot be
 * counted by mistake.
 */

const between = (from: IsoDate, to: IsoDate) => ({ gte: toDb(from), lte: toDb(to) });

export async function totalsFor(userId: string, from: IsoDate, to: IsoDate) {
  const groups = await prisma.transaction.groupBy({
    by: ['type'],
    where: { userId, date: between(from, to) },
    _sum: { amount: true },
    _count: true,
  });
  const income = dec(groups.find((g) => g.type === 'INCOME')?._sum.amount);
  const expenses = dec(groups.find((g) => g.type === 'EXPENSE')?._sum.amount);
  const net = income.minus(expenses);
  return {
    income: money(income),
    expenses: money(expenses),
    net: money(net),
    savingsRate: percentOf(net, income),
    transactionCount: groups.reduce((n, g) => n + g._count, 0),
  };
}

export type PeriodTotals = Awaited<ReturnType<typeof totalsFor>>;

export const compareTotals = (now: PeriodTotals, before: PeriodTotals) => ({
  income: percentChange(now.income, before.income),
  expenses: percentChange(now.expenses, before.expenses),
  net: percentChange(now.net, before.net),
});

export async function categoryTotals(
  userId: string,
  type: 'INCOME' | 'EXPENSE',
  range: { from: IsoDate; to: IsoDate },
  previous: { from: IsoDate; to: IsoDate },
) {
  const group = (r: { from: IsoDate; to: IsoDate }) =>
    prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { userId, type, date: between(r.from, r.to) },
      _sum: { amount: true },
      _count: true,
    });
  const [now, before, categories] = await Promise.all([group(range), group(previous), prisma.category.findMany({ where: { userId, type } })]);
  const total = now.reduce((sum, g) => sum.plus(dec(g._sum.amount)), dec(0));
  const earlier = new Map(before.map((g) => [g.categoryId, g._sum.amount]));
  const byId = new Map(categories.map((c) => [c.id, c]));
  return now
    .map((g) => {
      const { id, name, icon, color } = byId.get(g.categoryId)!;
      const amount = dec(g._sum.amount);
      return {
        id,
        name,
        icon,
        color,
        amount: money(amount),
        share: percentOf(amount, total) ?? 0,
        count: g._count,
        previousAmount: money(earlier.get(g.categoryId)),
        change: percentChange(amount, earlier.get(g.categoryId)),
      };
    })
    .sort((a, b) => dec(b.amount).cmp(a.amount) || a.name.localeCompare(b.name));
}

/** One row per calendar month, with zeros for months without records. */
export async function monthlyTotals(userId: string, from: IsoDate, to: IsoDate) {
  const rows = await prisma.$queryRaw<{ month: string; income: string; expenses: string }[]>`
    SELECT to_char(date, 'YYYY-MM') AS month,
           COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME'), 0)::text AS income,
           COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE'), 0)::text AS expenses
      FROM transactions
     WHERE user_id = ${userId}::uuid AND date BETWEEN ${from}::date AND ${to}::date
     GROUP BY 1`;
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  return listMonths(from, to).map((month) => {
    const income = dec(byMonth.get(month)?.income);
    const expenses = dec(byMonth.get(month)?.expenses);
    const net = income.minus(expenses);
    return { month, income: money(income), expenses: money(expenses), net: money(net), savingsRate: percentOf(net, income) };
  });
}

/** A chart needs a few months to show a trend, so short ranges are widened to six whole months. */
export function trendRange(from: IsoDate, to: IsoDate, today: IsoDate, least = 6) {
  const start = addMonths(monthStart(to), -(least - 1));
  const end = monthEnd(to);
  return { from: from < start ? monthStart(from) : start, to: end > today && to <= today ? today : end };
}

export async function movedToSavings(userId: string, from: IsoDate, to: IsoDate) {
  const groups = await prisma.savingsContribution.groupBy({
    by: ['type'],
    where: { userId, date: between(from, to) },
    _sum: { amount: true },
  });
  const total = (type: string) => dec(groups.find((g) => g.type === type)?._sum.amount);
  return money(total('DEPOSIT').minus(total('WITHDRAWAL')));
}
