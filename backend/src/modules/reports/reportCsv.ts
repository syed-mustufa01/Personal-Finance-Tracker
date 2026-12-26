import { toCsv } from '../../lib/csv.js';
import type { ReportData } from './reports.service.js';

export function reportToCsv(r: ReportData) {
  const percent = (v: number | null) => (v === null ? '' : v);
  return toCsv([
    ['Mizan financial report'],
    ['From', r.from],
    ['To', r.to],
    ['Currency', r.currency],
    [],
    ['Summary', 'This period', `Previous (${r.previous.from} to ${r.previous.to})`, 'Change %'],
    ['Income', r.totals.income, r.previous.totals.income, percent(r.changes.income)],
    ['Expenses', r.totals.expenses, r.previous.totals.expenses, percent(r.changes.expenses)],
    ['Net cash flow', r.totals.net, r.previous.totals.net, percent(r.changes.net)],
    ['Savings rate %', percent(r.totals.savingsRate), percent(r.previous.totals.savingsRate)],
    ['Average daily spending', r.totals.averageDailySpending],
    ['Moved to savings goals', r.totals.movedToSavings],
    ['Transactions', r.totals.transactionCount, r.previous.totals.transactionCount],
    [],
    ['Month', 'Income', 'Expenses', 'Net', 'Savings rate %'],
    ...r.months.map((m) => [m.month, m.income, m.expenses, m.net, percent(m.savingsRate)]),
    [],
    ['Spending by category', 'Amount', 'Share %', 'Transactions', 'Previous', 'Change %'],
    ...r.expenseCategories.map((c) => [c.name, c.amount, c.share, c.count, c.previousAmount, percent(c.change)]),
    [],
    ['Income by category', 'Amount', 'Share %', 'Transactions', 'Previous', 'Change %'],
    ...r.incomeCategories.map((c) => [c.name, c.amount, c.share, c.count, c.previousAmount, percent(c.change)]),
    [],
    ['Budget', 'Category', 'Limit', 'Spent', 'Remaining', 'Used %'],
    ...r.budgets.flatMap((b) => [
      [b.month, 'Total', b.limit, b.spent, b.remaining, b.percentUsed],
      ...b.items.map((i) => [b.month, i.category.name, i.limit, i.spent, i.remaining, i.percentUsed]),
    ]),
  ]);
}
