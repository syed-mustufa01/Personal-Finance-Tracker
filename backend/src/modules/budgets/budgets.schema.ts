import { z } from 'zod';
import { CategoryRef, Id, isoMonth, Money, positiveMoney } from '../../lib/schemas.js';

export const BudgetStatus = z.enum(['ON_TRACK', 'WARNING', 'EXCEEDED']).meta({ description: 'WARNING from 80%, EXCEEDED above 100%' });

const Progress = {
  limit: Money,
  spent: Money,
  remaining: Money.meta({ description: 'Negative when overspent' }),
  percentUsed: z.number(),
  status: BudgetStatus,
};

export const Budget = z.object({
  id: Id,
  month: isoMonth,
  ...Progress,
  allocated: Money.meta({ description: 'The sum of the category limits' }),
  items: z.array(z.object({ id: Id, category: CategoryRef, ...Progress })),
  otherSpending: Money.meta({ description: 'Spending in categories without a limit of their own' }),
});
export const BudgetSummary = z.object({ id: Id, month: isoMonth, ...Progress });

const items = z
  .array(z.object({ categoryId: z.uuid('Choose a category'), limit: positiveMoney }))
  .max(100)
  .default([]);
export const createBudgetBody = z.object({ month: isoMonth, totalLimit: positiveMoney, items });
export const updateBudgetBody = z.object({ totalLimit: positiveMoney, items });
export const monthParams = z.object({ month: isoMonth });
