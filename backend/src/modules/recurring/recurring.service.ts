import type { z } from 'zod';
import type { RecurrenceFrequency } from '../../generated/prisma/enums.js';
import { addDays, fromDb, type IsoDate, occurrence, toDb } from '../../lib/dates.js';
import { conflict, invalidField, notFound } from '../../lib/errors.js';
import { money } from '../../lib/money.js';
import { type Db, inTransaction, type Prisma, prisma } from '../../lib/prisma.js';
import { requireAccount } from '../accounts/accounts.service.js';
import { syncBudgetAlerts } from '../budgets/budgetAlerts.service.js';
import { requireCategory } from '../categories/categories.service.js';
import { userToday } from '../settings/settings.service.js';
import type { recurringBody, updateRecurringBody } from './recurring.schema.js';

type Input = z.output<typeof recurringBody>;
const include = { account: true, category: true } satisfies Prisma.RecurringTransactionInclude;
type Row = Prisma.RecurringTransactionGetPayload<{ include: typeof include }>;

const present = (r: Row) => ({
  ...r,
  amount: money(r.amount),
  startDate: fromDb(r.startDate),
  endDate: r.endDate && fromDb(r.endDate),
  nextDate: r.nextDate && fromDb(r.nextDate),
});

export async function listRecurring(userId: string) {
  const rows = await prisma.recurringTransaction.findMany({
    where: { userId },
    include,
    orderBy: [{ isActive: 'desc' }, { nextDate: { sort: 'asc', nulls: 'last' } }, { title: 'asc' }],
  });
  return rows.map(present);
}

async function findOwn(db: Db, userId: string, id: string) {
  const row = await db.recurringTransaction.findFirst({ where: { id, userId }, include });
  if (!row) throw notFound('The recurring transaction');
  return row;
}

async function assertNoTwin(
  db: Db,
  userId: string,
  r: { accountId: string; type: Row['type']; title: string; amount: Prisma.Decimal | string; frequency: RecurrenceFrequency },
  exceptId?: string,
) {
  const twin = await db.recurringTransaction.findFirst({
    where: {
      userId,
      isActive: true,
      accountId: r.accountId,
      type: r.type,
      title: { equals: r.title, mode: 'insensitive' },
      amount: r.amount,
      frequency: r.frequency,
      id: exceptId ? { not: exceptId } : undefined,
    },
  });
  if (twin) throw conflict(`"${twin.title}" already repeats with this amount and frequency, so it would be recorded twice.`);
}

/**
 * Records every due date up to today. The row is locked while it runs, and the
 * database accepts each due date once, so overlapping runs cannot pay twice.
 */
async function recordDue(tx: Db, id: string, today: IsoDate): Promise<number> {
  await tx.$queryRaw`SELECT id FROM recurring_transactions WHERE id = ${id}::uuid FOR UPDATE`;
  const schedule = await tx.recurringTransaction.findUnique({ where: { id } });
  if (!schedule?.isActive || !schedule.nextDate) return 0;

  const start = fromDb(schedule.startDate);
  const end = schedule.endDate && fromDb(schedule.endDate);
  const due: IsoDate[] = [];
  let step = schedule.occurrenceCount;
  let next = occurrence(start, schedule.frequency, step);
  while (next <= today && (!end || next <= end)) {
    due.push(next);
    next = occurrence(start, schedule.frequency, ++step);
  }
  const ended = Boolean(end && next > end);

  if (due.length) {
    await tx.transaction.createMany({
      data: due.map((date) => ({
        userId: schedule.userId,
        accountId: schedule.accountId,
        categoryId: schedule.categoryId,
        type: schedule.type,
        title: schedule.title,
        amount: schedule.amount,
        date: toDb(date),
        paymentMethod: schedule.paymentMethod,
        notes: schedule.notes,
        recurringId: id,
        occurrenceDate: toDb(date),
      })),
      skipDuplicates: true,
    });
  }
  await tx.recurringTransaction.update({ where: { id }, data: { occurrenceCount: step, nextDate: ended ? null : toDb(next) } });
  return due.length;
}

export async function processDueRecurring(userId: string, today: IsoDate) {
  const due = await prisma.recurringTransaction.findMany({
    where: { userId, isActive: true, nextDate: { lte: toDb(today) } },
    select: { id: true },
  });
  let recorded = 0;
  for (const { id } of due) recorded += await inTransaction((tx) => recordDue(tx, id, today));
  return recorded;
}

/** Joins the caller's transaction, so a first payment and its schedule are saved together or not at all. */
export async function createRecurringIn(tx: Db, userId: string, input: Input) {
  const today = await userToday(userId, tx);
  if (input.startDate < addDays(today, -366)) throw invalidField('startDate', 'Start within the last year');
  if (input.endDate && input.endDate < input.startDate) throw invalidField('endDate', 'The end date must not be before the start date');
  await requireAccount(tx, userId, input.accountId);
  await requireCategory(tx, userId, input.categoryId, input.type);
  await assertNoTwin(tx, userId, input);

  const { id } = await tx.recurringTransaction.create({
    data: {
      ...input,
      userId,
      startDate: toDb(input.startDate),
      endDate: input.endDate && toDb(input.endDate),
      nextDate: toDb(input.startDate),
    },
  });
  await recordDue(tx, id, today);
  await syncBudgetAlerts(userId, tx);
  return id;
}

export const createRecurring = (userId: string, input: Input) =>
  inTransaction(async (tx) => present(await findOwn(tx, userId, await createRecurringIn(tx, userId, input))));

/** Changes apply from the next due date on. Payments already recorded stay as they are. */
export const updateRecurring = (userId: string, id: string, input: z.output<typeof updateRecurringBody>) =>
  inTransaction(async (tx) => {
    const before = await findOwn(tx, userId, id);
    await requireAccount(tx, userId, input.accountId, 'accountId', before.accountId);
    await requireCategory(tx, userId, input.categoryId, before.type);
    if (before.isActive) await assertNoTwin(tx, userId, { ...input, type: before.type }, id);

    let { startDate, occurrenceCount } = before;
    // A new frequency counts from the next date that was already promised.
    if (input.frequency !== before.frequency && before.nextDate) {
      startDate = before.nextDate;
      occurrenceCount = 0;
    }
    const next = occurrence(fromDb(startDate), input.frequency, occurrenceCount);
    if (input.endDate && input.endDate < fromDb(startDate)) {
      throw invalidField('endDate', `Choose ${fromDb(startDate)} or later`);
    }
    await tx.recurringTransaction.update({
      where: { id },
      data: {
        ...input,
        startDate,
        occurrenceCount,
        endDate: input.endDate && toDb(input.endDate),
        nextDate: input.endDate && next > input.endDate ? null : toDb(next),
      },
    });
    // Moving the end date later can bring back dates that are already due.
    await recordDue(tx, id, await userToday(userId, tx));
    await syncBudgetAlerts(userId, tx);
    return present(await findOwn(tx, userId, id));
  });

/** Dates that pass during a pause are skipped, not recorded afterwards. */
export const setRecurringActive = (userId: string, id: string, isActive: boolean) =>
  inTransaction(async (tx) => {
    const row = await findOwn(tx, userId, id);
    if (row.isActive === isActive) return present(row);
    if (!isActive) return present(await tx.recurringTransaction.update({ where: { id }, data: { isActive }, include }));

    if (row.account.isArchived) throw conflict('Its account is archived. Restore the account or choose another one first.');
    await assertNoTwin(tx, userId, row, id);
    const today = await userToday(userId, tx);
    let step = row.occurrenceCount;
    while (occurrence(fromDb(row.startDate), row.frequency, step) < today) step++;
    const next = occurrence(fromDb(row.startDate), row.frequency, step);
    const ended = Boolean(row.endDate && next > fromDb(row.endDate));
    await tx.recurringTransaction.update({ where: { id }, data: { isActive, occurrenceCount: step, nextDate: ended ? null : toDb(next) } });
    await recordDue(tx, id, today);
    await syncBudgetAlerts(userId, tx);
    return present(await findOwn(tx, userId, id));
  });

export async function deleteRecurring(userId: string, id: string) {
  const { count } = await prisma.recurringTransaction.deleteMany({ where: { id, userId } });
  if (!count) throw notFound('The recurring transaction');
}
