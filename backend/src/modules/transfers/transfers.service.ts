import type { z } from 'zod';
import { fromDb, toDb } from '../../lib/dates.js';
import { notFound } from '../../lib/errors.js';
import { money } from '../../lib/money.js';
import { type Db, inTransaction, type Prisma, prisma } from '../../lib/prisma.js';
import { pageMeta } from '../../lib/schemas.js';
import { requireAccount } from '../accounts/accounts.service.js';
import { assertNotFuture } from '../settings/settings.service.js';
import type { listTransfersQuery, transferBody } from './transfers.schema.js';

type Input = z.output<typeof transferBody>;
const include = { fromAccount: true, toAccount: true } satisfies Prisma.AccountTransferInclude;
type Row = Prisma.AccountTransferGetPayload<{ include: typeof include }>;
const present = (t: Row) => ({ ...t, amount: money(t.amount), date: fromDb(t.date) });

export async function listTransfers(userId: string, { page, pageSize, accountId }: z.output<typeof listTransfersQuery>) {
  const where: Prisma.AccountTransferWhereInput = {
    userId,
    ...(accountId && { OR: [{ fromAccountId: accountId }, { toAccountId: accountId }] }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.accountTransfer.findMany({
      where,
      include,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.accountTransfer.count({ where }),
  ]);
  return { data: rows.map(present), meta: pageMeta(page, pageSize, total) };
}

async function check(db: Db, userId: string, input: Input, before?: Row) {
  await assertNotFuture(userId, input.date, db);
  await requireAccount(db, userId, input.fromAccountId, 'fromAccountId', before?.fromAccountId);
  await requireAccount(db, userId, input.toAccountId, 'toAccountId', before?.toAccountId);
}

export const createTransfer = (userId: string, input: Input) =>
  inTransaction(async (tx) => {
    await check(tx, userId, input);
    return present(await tx.accountTransfer.create({ data: { ...input, date: toDb(input.date), userId }, include }));
  });

export const updateTransfer = (userId: string, id: string, input: Input) =>
  inTransaction(async (tx) => {
    const before = await tx.accountTransfer.findFirst({ where: { id, userId }, include });
    if (!before) throw notFound('The transfer');
    await check(tx, userId, input, before);
    return present(await tx.accountTransfer.update({ where: { id }, data: { ...input, date: toDb(input.date) }, include }));
  });

export async function deleteTransfer(userId: string, id: string) {
  const { count } = await prisma.accountTransfer.deleteMany({ where: { id, userId } });
  if (!count) throw notFound('The transfer');
}
