import type { z } from 'zod';
import { toCsv } from '../../lib/csv.js';
import { fromDb, toDb } from '../../lib/dates.js';
import { notFound } from '../../lib/errors.js';
import { money } from '../../lib/money.js';
import { type Db, inTransaction, type Prisma, prisma } from '../../lib/prisma.js';
import { pageMeta } from '../../lib/schemas.js';
import { requireAccount } from '../accounts/accounts.service.js';
import { syncBudgetAlerts } from '../budgets/budgetAlerts.service.js';
import { requireCategory } from '../categories/categories.service.js';
import { createRecurringIn } from '../recurring/recurring.service.js';
import { assertNotFuture } from '../settings/settings.service.js';
import type { createTransactionBody, exportTransactionsQuery, listTransactionsQuery, updateTransactionBody } from './transactions.schema.js';

type Filters = z.output<typeof exportTransactionsQuery>;
type Input = z.output<typeof updateTransactionBody>;

const include = { account: true, category: true } satisfies Prisma.TransactionInclude;
type Row = Prisma.TransactionGetPayload<{ include: typeof include }>;
export const presentTransaction = (t: Row) => ({ ...t, amount: money(t.amount), date: fromDb(t.date) });

const contains = (search: string) => ({ contains: search.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const });

function buildWhere(userId: string, q: Filters): Prisma.TransactionWhereInput {
  return {
    userId,
    type: q.type,
    accountId: q.accountId,
    paymentMethod: q.paymentMethod,
    ...(q.categoryIds?.length && { categoryId: { in: q.categoryIds } }),
    ...((q.from || q.to) && { date: { gte: q.from && toDb(q.from), lte: q.to && toDb(q.to) } }),
    ...((q.minAmount !== undefined || q.maxAmount !== undefined) && { amount: { gte: q.minAmount, lte: q.maxAmount } }),
    ...(q.search && {
      OR: [{ title: contains(q.search) }, { notes: contains(q.search) }, { category: { name: contains(q.search) } }],
    }),
  };
}

/** The last two keys make the order complete, so no row can repeat or go missing between pages. */
const buildOrder = ({ sort, order }: Filters): Prisma.TransactionOrderByWithRelationInput[] => [
  { [sort]: order },
  ...(sort === 'date' ? [] : [{ date: 'desc' as const }]),
  { createdAt: sort === 'date' ? order : 'desc' },
  { id: 'asc' },
];

export async function listTransactions(userId: string, query: z.output<typeof listTransactionsQuery>) {
  const { page, pageSize } = query;
  const where = buildWhere(userId, query);
  const [rows, groups] = await Promise.all([
    prisma.transaction.findMany({ where, include, orderBy: buildOrder(query), skip: (page - 1) * pageSize, take: pageSize }),
    prisma.transaction.groupBy({ by: ['type'], where, _sum: { amount: true }, _count: true }),
  ]);
  const total = (type: Row['type']) => money(groups.find((g) => g.type === type)?._sum.amount);
  return {
    data: rows.map(presentTransaction),
    meta: pageMeta(page, pageSize, groups.reduce((n, g) => n + g._count, 0)),
    totals: { income: total('INCOME'), expenses: total('EXPENSE') },
  };
}

export async function recentTransactions(userId: string, take: number) {
  const rows = await prisma.transaction.findMany({ where: { userId }, include, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take });
  return rows.map(presentTransaction);
}

async function findOwn(db: Db, userId: string, id: string) {
  const row = await db.transaction.findFirst({ where: { id, userId }, include });
  if (!row) throw notFound('The transaction');
  return row;
}

export const getTransaction = async (userId: string, id: string) => presentTransaction(await findOwn(prisma, userId, id));

async function check(db: Db, userId: string, input: Input, before?: Row) {
  await assertNotFuture(userId, input.date, db);
  await requireAccount(db, userId, input.accountId, 'accountId', before?.accountId);
  await requireCategory(db, userId, input.categoryId, input.type);
}

export const createTransaction = (userId: string, { recurring, ...input }: z.output<typeof createTransactionBody>) =>
  inTransaction(async (tx) => {
    await check(tx, userId, input);
    if (recurring) {
      const { date, ...rest } = input;
      // The schedule records this first payment itself, so it is linked to it and counted once.
      const recurringId = await createRecurringIn(tx, userId, { ...rest, ...recurring, startDate: date });
      return presentTransaction(await tx.transaction.findFirstOrThrow({ where: { recurringId, occurrenceDate: toDb(date) }, include }));
    }
    const row = await tx.transaction.create({ data: { ...input, date: toDb(input.date), userId }, include });
    await syncBudgetAlerts(userId, tx);
    return presentTransaction(row);
  });

export const updateTransaction = (userId: string, id: string, input: Input) =>
  inTransaction(async (tx) => {
    await check(tx, userId, input, await findOwn(tx, userId, id));
    const row = await tx.transaction.update({ where: { id }, data: { ...input, date: toDb(input.date) }, include });
    await syncBudgetAlerts(userId, tx);
    return presentTransaction(row);
  });

export const deleteTransaction = (userId: string, id: string) =>
  inTransaction(async (tx) => {
    const { count } = await tx.transaction.deleteMany({ where: { id, userId } });
    if (!count) throw notFound('The transaction');
    await syncBudgetAlerts(userId, tx);
  });

export async function exportTransactions(userId: string, query: Filters) {
  const rows = await prisma.transaction.findMany({ where: buildWhere(userId, query), include, orderBy: buildOrder(query) });
  const { currency } = await prisma.userSettings.findUniqueOrThrow({ where: { userId } });
  return toCsv([
    ['Date', 'Type', 'Title', 'Category', 'Account', 'Payment method', `Amount (${currency})`, 'Recurring', 'Notes'],
    ...rows.map((t) => [
      fromDb(t.date),
      t.type === 'INCOME' ? 'Income' : 'Expense',
      t.title,
      t.category.name,
      t.account.name,
      t.paymentMethod.replaceAll('_', ' ').toLowerCase(),
      money(t.amount),
      t.recurringId ? 'yes' : 'no',
      t.notes,
    ]),
  ]);
}
