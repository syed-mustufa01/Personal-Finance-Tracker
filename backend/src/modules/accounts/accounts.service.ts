import type { z } from 'zod';
import { conflict, invalidField, notFound } from '../../lib/errors.js';
import { dec, money } from '../../lib/money.js';
import { type Db, prisma } from '../../lib/prisma.js';
import { pageMeta } from '../../lib/schemas.js';
import type { activityQuery, createAccountBody, updateAccountBody } from './accounts.schema.js';
import { accountBalances, movements } from './balance.sql.js';

export async function listAccounts(userId: string) {
  const [accounts, balances] = await Promise.all([
    prisma.account.findMany({ where: { userId }, orderBy: [{ isArchived: 'asc' }, { createdAt: 'asc' }] }),
    accountBalances(userId),
  ]);
  return accounts.map((account) => ({
    ...account,
    openingBalance: money(account.openingBalance),
    balance: money(balances.get(account.id)?.balance),
    hasActivity: (balances.get(account.id)?.count ?? 0) > 0,
  }));
}

export async function getAccount(userId: string, id: string) {
  const account = (await listAccounts(userId)).find((a) => a.id === id);
  if (!account) throw notFound('The account');
  return account;
}

/** Throws unless the account is this user's and open for new entries. `keepId` is the account an entry already uses. */
export async function requireAccount(db: Db, userId: string, id: string, field = 'accountId', keepId?: string | null) {
  const account = await db.account.findFirst({ where: { id, userId } });
  if (!account) throw invalidField(field, 'Choose one of your accounts');
  if (account.isArchived && id !== keepId) throw invalidField(field, 'That account is archived. Restore it to use it again');
  return account;
}

async function assertNameFree(userId: string, name: string, exceptId?: string) {
  const taken = await prisma.account.findFirst({
    where: { userId, name: { equals: name, mode: 'insensitive' }, id: exceptId ? { not: exceptId } : undefined },
  });
  if (taken) throw conflict(`You already have an account named "${taken.name}".`);
}

export async function createAccount(userId: string, data: z.output<typeof createAccountBody>) {
  await assertNameFree(userId, data.name);
  const { id } = await prisma.account.create({ data: { ...data, userId } });
  return getAccount(userId, id);
}

export async function updateAccount(userId: string, id: string, data: z.output<typeof updateAccountBody>) {
  await getAccount(userId, id);
  if (data.name) await assertNameFree(userId, data.name, id);
  if (data.isArchived) {
    const schedules = await prisma.recurringTransaction.count({ where: { userId, accountId: id, isActive: true } });
    if (schedules) throw conflict('Active recurring transactions use this account. Pause them or move them to another account first.');
  }
  await prisma.account.update({ where: { id }, data });
  return getAccount(userId, id);
}

export async function deleteAccount(userId: string, id: string) {
  const account = await getAccount(userId, id);
  const schedules = await prisma.recurringTransaction.count({ where: { userId, accountId: id } });
  if (account.hasActivity || schedules) {
    throw conflict('This account has history, so deleting it would change past reports. Archive it instead.');
  }
  await prisma.account.delete({ where: { id } });
}

export async function accountActivity(userId: string, id: string, { page, pageSize }: z.output<typeof activityQuery>) {
  const account = await prisma.account.findFirst({ where: { id, userId } });
  if (!account) throw notFound('The account');
  type Row = { id: string; kind: 'INCOME'; title: string; date: string; change: string; running: string; total: number };
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT id, kind, title, date::text AS date, change::text AS change,
           (SUM(change) OVER (ORDER BY date, created_at, id))::text AS running,
           (COUNT(*) OVER ())::int AS total
      FROM (${movements(userId)}) m
     WHERE account_id = ${id}::uuid
     ORDER BY m.date DESC, m.created_at DESC, m.id DESC
     LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;
  return {
    data: rows.map(({ running, total: _total, ...row }) => ({
      ...row,
      change: money(row.change),
      balanceAfter: money(dec(account.openingBalance).plus(running)),
    })),
    meta: pageMeta(page, pageSize, rows[0]?.total ?? 0),
  };
}
