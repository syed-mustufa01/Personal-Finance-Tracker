import { type IsoDate, monthKey, previousPeriod } from '../../lib/dates.js';
import { money, sum } from '../../lib/money.js';
import { listAccounts } from '../accounts/accounts.service.js';
import { balanceTrend } from '../accounts/balance.sql.js';
import { getBudgetForMonth } from '../budgets/budgets.service.js';
import { listGoals } from '../goals/goals.service.js';
import { categoryTotals, compareTotals, monthlyTotals, totalsFor, trendRange } from '../reports/reports.queries.js';
import { userToday } from '../settings/settings.service.js';
import { recentTransactions } from '../transactions/transactions.service.js';

export async function buildDashboard(userId: string, from: IsoDate, requestedTo: IsoDate) {
  const today = await userToday(userId);
  // Days that have not happened yet would only flatten the balance line and skew the comparison.
  const to = from <= today && requestedTo > today ? today : requestedTo;
  const before = previousPeriod(from, to);
  const trend = trendRange(from, to, today);

  const [totals, previousTotals, accounts, balance, months, expenseCategories, recent, budget, goals] = await Promise.all([
    totalsFor(userId, from, to),
    totalsFor(userId, before.from, before.to),
    listAccounts(userId),
    balanceTrend(userId, from, to),
    monthlyTotals(userId, trend.from, trend.to),
    categoryTotals(userId, 'EXPENSE', { from, to }, before),
    recentTransactions(userId, 6),
    getBudgetForMonth(userId, monthKey(today)),
    listGoals(userId),
  ]);

  return {
    from,
    to,
    totalBalance: money(sum(accounts.map((a) => a.balance))),
    totalSavings: money(sum(goals.map((g) => g.saved))),
    totals,
    previous: { ...before, totals: previousTotals },
    changes: compareTotals(totals, previousTotals),
    accounts,
    balanceTrend: balance,
    months,
    expenseCategories,
    recentTransactions: recent,
    budget,
    goals: goals.filter((g) => g.status === 'ACTIVE'),
  };
}
