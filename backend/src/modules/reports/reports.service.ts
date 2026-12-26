import { daysBetween, fromDb, type IsoDate, monthEnd, monthKey, previousPeriod, toDb } from '../../lib/dates.js';
import { dec, money } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';
import { getBudgetForMonth } from '../budgets/budgets.service.js';
import { getSettings, userToday } from '../settings/settings.service.js';
import { categoryTotals, compareTotals, monthlyTotals, movedToSavings, totalsFor, trendRange } from './reports.queries.js';

async function budgetsIn(userId: string, from: IsoDate, to: IsoDate) {
  const rows = await prisma.budget.findMany({
    where: { userId, month: { gte: toDb(`${from.slice(0, 7)}-01`), lte: toDb(to) } },
    select: { month: true },
    orderBy: { month: 'asc' },
  });
  const budgets = await Promise.all(rows.map((b) => getBudgetForMonth(userId, monthKey(fromDb(b.month)))));
  return budgets.filter((b) => b !== null);
}

export async function buildReport(userId: string, from: IsoDate, to: IsoDate) {
  const [{ currency }, today] = await Promise.all([getSettings(userId), userToday(userId)]);
  // While a month or year is still running, compare it with the same days of the one before.
  const soFar = from <= today && today < to ? today : to;
  const before = previousPeriod(from, soFar);
  const trend = trendRange(from, to, today);

  const [totals, previousTotals, expenseCategories, incomeCategories, months, saved, budgets, largest] = await Promise.all([
    totalsFor(userId, from, to),
    totalsFor(userId, before.from, before.to),
    categoryTotals(userId, 'EXPENSE', { from, to }, before),
    categoryTotals(userId, 'INCOME', { from, to }, before),
    monthlyTotals(userId, trend.from, trend.to),
    movedToSavings(userId, from, to),
    budgetsIn(userId, from, to),
    prisma.transaction.findMany({
      where: { userId, type: 'EXPENSE', date: { gte: toDb(from), lte: toDb(to) } },
      orderBy: [{ amount: 'desc' }, { date: 'desc' }],
      take: 5,
      include: { category: true },
    }),
  ]);

  return {
    from,
    to,
    currency,
    totals: {
      ...totals,
      averageDailySpending: money(dec(totals.expenses).div(daysBetween(from, soFar) + 1)),
      movedToSavings: saved,
    },
    previous: { ...before, totals: previousTotals },
    changes: compareTotals(totals, previousTotals),
    expenseCategories,
    incomeCategories,
    months,
    budgets,
    largestExpenses: largest.map((t) => ({ id: t.id, title: t.title, amount: money(t.amount), date: fromDb(t.date), category: t.category.name })),
  };
}

export type ReportData = Awaited<ReturnType<typeof buildReport>>;

export const monthlyReport = (userId: string, month: string) => buildReport(userId, `${month}-01`, monthEnd(`${month}-01`));
export const annualReport = (userId: string, year: number) => buildReport(userId, `${year}-01-01`, `${year}-12-31`);
