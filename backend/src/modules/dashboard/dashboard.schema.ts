import { z } from 'zod';
import { DateOut, Money } from '../../lib/schemas.js';
import { Account } from '../accounts/accounts.schema.js';
import { Budget } from '../budgets/budgets.schema.js';
import { Goal } from '../goals/goals.schema.js';
import { CategoryTotal, Changes, MonthTotal, Totals } from '../reports/reports.schema.js';
import { Transaction } from '../transactions/transactions.schema.js';

export const Dashboard = z.object({
  from: DateOut,
  to: DateOut,
  totalBalance: Money.meta({ description: 'All accounts together, today' }),
  totalSavings: Money.meta({ description: 'Money set aside in goals. Not part of the balance.' }),
  totals: Totals,
  previous: z.object({ from: DateOut, to: DateOut, totals: Totals }),
  changes: Changes,
  accounts: z.array(Account),
  balanceTrend: z.array(z.object({ date: DateOut, balance: Money })),
  months: z.array(MonthTotal),
  expenseCategories: z.array(CategoryTotal),
  recentTransactions: z.array(Transaction),
  budget: Budget.nullable().meta({ description: 'The budget of the current month' }),
  goals: z.array(Goal).meta({ description: 'Goals that are still active' }),
});
