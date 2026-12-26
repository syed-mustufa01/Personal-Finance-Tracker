import type { z } from 'zod';
import { addMonths, fromDb, monthEnd, monthKey, monthName, toDb } from '../../lib/dates.js';
import { conflict, invalidField, notFound } from '../../lib/errors.js';
import { dec, type Decimal, money, sum } from '../../lib/money.js';
import { type Db, inTransaction, type Prisma, prisma } from '../../lib/prisma.js';
import { syncBudgetAlerts } from './budgetAlerts.service.js';
import { budgetProgress } from './budgetMath.js';
import type { createBudgetBody, updateBudgetBody } from './budgets.schema.js';

type Items = z.output<typeof updateBudgetBody>['items'];
const include = { items: { include: { category: true }, orderBy: { limit: 'desc' } } } satisfies Prisma.BudgetInclude;
type Row = Prisma.BudgetGetPayload<{ include: typeof include }>;

const firstDay = (month: string) => toDb(`${month}-01`);

/** Spending per category in one month. */
export async function monthSpending(db: Db, userId: string, month: Date) {
  const groups = await db.transaction.groupBy({
    by: ['categoryId'],
    where: { userId, type: 'EXPENSE', date: { gte: month, lte: toDb(monthEnd(fromDb(month))) } },
    _sum: { amount: true },
  });
  return new Map<string, Decimal>(groups.map((g) => [g.categoryId, dec(g._sum.amount)]));
}

async function present(db: Db, budget: Row) {
  const spending = await monthSpending(db, budget.userId, budget.month);
  const total = sum([...spending.values()]);
  const budgeted = sum(budget.items.map((i) => spending.get(i.categoryId)));
  return {
    id: budget.id,
    month: monthKey(fromDb(budget.month)),
    ...budgetProgress(budget.totalLimit, total),
    allocated: money(sum(budget.items.map((i) => i.limit))),
    items: budget.items.map((i) => ({ id: i.id, category: i.category, ...budgetProgress(i.limit, spending.get(i.categoryId)) })),
    otherSpending: money(total.minus(budgeted)),
  };
}

export async function listBudgets(userId: string, range?: { from: string; to: string }) {
  const budgets = await prisma.budget.findMany({
    where: { userId, ...(range && { month: { gte: firstDay(range.from.slice(0, 7)), lte: toDb(range.to) } }) },
    orderBy: { month: 'desc' },
  });
  if (!budgets.length) return [];
  const spent = await prisma.$queryRaw<{ month: string; spent: string }[]>`
    SELECT to_char(date, 'YYYY-MM') AS month, SUM(amount)::text AS spent
      FROM transactions WHERE user_id = ${userId}::uuid AND type = 'EXPENSE' GROUP BY 1`;
  const byMonth = new Map(spent.map((r) => [r.month, r.spent]));
  return budgets.map((b) => {
    const month = monthKey(fromDb(b.month));
    return { id: b.id, month, ...budgetProgress(b.totalLimit, byMonth.get(month)) };
  });
}

export async function getBudgetForMonth(userId: string, month: string) {
  const budget = await prisma.budget.findUnique({ where: { userId_month: { userId, month: firstDay(month) } }, include });
  return budget && present(prisma, budget);
}

async function checkItems(db: Db, userId: string, totalLimit: string, items: Items) {
  const ids = items.map((i) => i.categoryId);
  if (new Set(ids).size !== ids.length) throw invalidField('items', 'Each category can have one limit');
  const owned = await db.category.count({ where: { userId, type: 'EXPENSE', id: { in: ids } } });
  if (owned !== ids.length) throw invalidField('items', 'Choose from your expense categories');
  const allocated = sum(items.map((i) => i.limit));
  if (allocated.gt(totalLimit)) {
    throw invalidField('totalLimit', `The category limits add up to ${money(allocated)}, which is more than the total`);
  }
}

async function findOwn(db: Db, userId: string, id: string) {
  const budget = await db.budget.findFirst({ where: { id, userId }, include });
  if (!budget) throw notFound('The budget');
  return budget;
}

export const createBudget = (userId: string, { month, totalLimit, items }: z.output<typeof createBudgetBody>) =>
  inTransaction(async (tx) => {
    if (await tx.budget.findUnique({ where: { userId_month: { userId, month: firstDay(month) } } })) {
      throw conflict(`You already have a budget for ${monthName(month)}.`);
    }
    await checkItems(tx, userId, totalLimit, items);
    const budget = await tx.budget.create({ data: { userId, month: firstDay(month), totalLimit } });
    await tx.budgetItem.createMany({ data: items.map((i) => ({ ...i, budgetId: budget.id, userId })) });
    await syncBudgetAlerts(userId, tx);
    return present(tx, await findOwn(tx, userId, budget.id));
  });

export const updateBudget = (userId: string, id: string, { totalLimit, items }: z.output<typeof updateBudgetBody>) =>
  inTransaction(async (tx) => {
    await findOwn(tx, userId, id);
    await checkItems(tx, userId, totalLimit, items);
    await tx.budget.update({ where: { id }, data: { totalLimit } });
    await tx.budgetItem.deleteMany({ where: { budgetId: id } });
    await tx.budgetItem.createMany({ data: items.map((i) => ({ ...i, budgetId: id, userId })) });
    await syncBudgetAlerts(userId, tx);
    return present(tx, await findOwn(tx, userId, id));
  });

export const deleteBudget = (userId: string, id: string) =>
  inTransaction(async (tx) => {
    const { count } = await tx.budget.deleteMany({ where: { id, userId } });
    if (!count) throw notFound('The budget');
    await syncBudgetAlerts(userId, tx);
  });

/** Starts a month with the limits of the latest budget before it. */
export async function copyPreviousBudget(userId: string, month: string) {
  const previous = await prisma.budget.findFirst({
    where: { userId, month: { lte: toDb(addMonths(`${month}-01`, -1)) } },
    orderBy: { month: 'desc' },
    include,
  });
  if (!previous) throw notFound('An earlier budget');
  return createBudget(userId, {
    month,
    totalLimit: money(previous.totalLimit),
    items: previous.items.map((i) => ({ categoryId: i.categoryId, limit: money(i.limit) })),
  });
}
