import type { z } from 'zod';
import { fromDb, type IsoDate, monthsSpanned, toDb } from '../../lib/dates.js';
import { conflict, invalidField, notFound } from '../../lib/errors.js';
import { dec, type Decimal, formatMoney, money, percentOf } from '../../lib/money.js';
import { type Db, inTransaction, Prisma, prisma } from '../../lib/prisma.js';
import { requireAccount } from '../accounts/accounts.service.js';
import { notify } from '../notifications/notifications.service.js';
import { assertNotFuture, getSettings, userToday } from '../settings/settings.service.js';
import type { contributionBody, goalBody } from './goals.schema.js';

type Row = Prisma.SavingsGoalGetPayload<object>;

/** What is left, spread over the months up to and including the target month, and rounded up to the cent. */
export function monthlyNeeded(remaining: Decimal, targetDate: IsoDate | null, today: IsoDate): string | null {
  if (!targetDate || remaining.lte(0)) return null;
  const months = Math.max(1, monthsSpanned(today, targetDate));
  return remaining.div(months).toDecimalPlaces(2, Prisma.Decimal.ROUND_UP).toFixed(2);
}

async function savedByGoal(db: Db, userId: string, goalId?: string) {
  const groups = await db.savingsContribution.groupBy({ by: ['goalId', 'type'], where: { userId, goalId }, _sum: { amount: true } });
  const saved = new Map<string, Decimal>();
  for (const g of groups) {
    const change = dec(g._sum.amount).times(g.type === 'DEPOSIT' ? 1 : -1);
    saved.set(g.goalId, dec(saved.get(g.goalId)).plus(change));
  }
  return saved;
}

function present(goal: Row, savedValue: Decimal | undefined, today: IsoDate) {
  const saved = dec(savedValue);
  const left = dec(goal.targetAmount).minus(saved);
  const targetDate = goal.targetDate && fromDb(goal.targetDate);
  return {
    ...goal,
    targetAmount: money(goal.targetAmount),
    targetDate,
    completedAt: goal.completedAt?.toISOString() ?? null,
    saved: money(saved),
    remaining: money(left.isNegative() ? 0 : left),
    percent: percentOf(saved, goal.targetAmount) ?? 0,
    monthlyNeeded: goal.status === 'COMPLETED' ? null : monthlyNeeded(left, targetDate, today),
  };
}

export async function listGoals(userId: string) {
  const [goals, saved, today] = await Promise.all([
    prisma.savingsGoal.findMany({ where: { userId }, orderBy: [{ status: 'asc' }, { targetDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }] }),
    savedByGoal(prisma, userId),
    userToday(userId),
  ]);
  return goals.map((g) => present(g, saved.get(g.id), today));
}

async function findOwn(db: Db, userId: string, id: string) {
  const goal = await db.savingsGoal.findFirst({ where: { id, userId } });
  if (!goal) throw notFound('The savings goal');
  return goal;
}

export async function getGoal(userId: string, id: string, db: Db = prisma) {
  const goal = await findOwn(db, userId, id);
  const contributions = await db.savingsContribution.findMany({
    where: { goalId: id, userId },
    include: { account: { select: { id: true, name: true } } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
  });
  return {
    ...present(goal, (await savedByGoal(db, userId, id)).get(id), await userToday(userId, db)),
    contributions: contributions.map((c) => ({ ...c, amount: money(c.amount), date: fromDb(c.date) })),
  };
}

type GoalInput = z.output<typeof goalBody>;
const toData = (input: GoalInput) => ({ ...input, targetDate: input.targetDate && toDb(input.targetDate) });

export async function createGoal(userId: string, input: GoalInput) {
  if (input.targetDate && input.targetDate < (await userToday(userId))) {
    throw invalidField('targetDate', 'Choose a date that is still to come');
  }
  const { id } = await prisma.savingsGoal.create({ data: { ...toData(input), userId } });
  return getGoal(userId, id);
}

export const updateGoal = (userId: string, id: string, input: GoalInput) =>
  inTransaction(async (tx) => {
    await lockGoal(tx, userId, id);
    await tx.savingsGoal.update({ where: { id }, data: toData(input) });
    await announceIfReached(tx, userId, id);
    return getGoal(userId, id, tx);
  });

export async function setGoalStatus(userId: string, id: string, status: Row['status']) {
  const goal = await findOwn(prisma, userId, id);
  if (goal.status !== status) {
    await prisma.savingsGoal.update({ where: { id }, data: { status, completedAt: status === 'COMPLETED' ? new Date() : null } });
  }
  return getGoal(userId, id);
}

export async function deleteGoal(userId: string, id: string) {
  const { count } = await prisma.savingsGoal.deleteMany({ where: { id, userId } });
  if (!count) throw notFound('The savings goal');
}

/** Serialises changes to one goal, so two withdrawals at once cannot take out more than was saved. */
async function lockGoal(tx: Db, userId: string, id: string) {
  await tx.$queryRaw`SELECT id FROM savings_goals WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
  return findOwn(tx, userId, id);
}

async function announceIfReached(tx: Db, userId: string, id: string) {
  const goal = await findOwn(tx, userId, id);
  const saved = dec((await savedByGoal(tx, userId, id)).get(id));
  if (saved.lt(goal.targetAmount)) return;
  const { currency } = await getSettings(userId, tx);
  await notify(tx, userId, {
    type: 'GOAL_ACHIEVED',
    title: `You reached your ${goal.name} goal`,
    body: `${formatMoney(saved, currency)} saved of ${formatMoney(goal.targetAmount, currency)}. You can now mark it as completed.`,
    link: '/goals',
    dedupeKey: `goal:${id}:reached:${money(goal.targetAmount)}`,
  });
}

export const addContribution = (userId: string, goalId: string, input: z.output<typeof contributionBody>) =>
  inTransaction(async (tx) => {
    const goal = await lockGoal(tx, userId, goalId);
    if (goal.status === 'COMPLETED' && input.type === 'DEPOSIT') throw conflict('This goal is completed. Reopen it to add more.');
    await assertNotFuture(userId, input.date, tx);
    if (input.accountId) await requireAccount(tx, userId, input.accountId);
    if (input.type === 'WITHDRAWAL') {
      const saved = dec((await savedByGoal(tx, userId, goalId)).get(goalId));
      if (saved.lt(input.amount)) throw invalidField('amount', `You can take out up to ${money(saved)}`);
    }
    await tx.savingsContribution.create({ data: { ...input, date: toDb(input.date), goalId, userId } });
    if (input.type === 'DEPOSIT') await announceIfReached(tx, userId, goalId);
    return getGoal(userId, goalId, tx);
  });

export const deleteContribution = (userId: string, goalId: string, id: string) =>
  inTransaction(async (tx) => {
    await lockGoal(tx, userId, goalId);
    const { count } = await tx.savingsContribution.deleteMany({ where: { id, goalId, userId } });
    if (!count) throw notFound('The contribution');
    if (dec((await savedByGoal(tx, userId, goalId)).get(goalId)).isNegative()) {
      throw conflict('Later withdrawals used this money. Delete those first.');
    }
    return getGoal(userId, goalId, tx);
  });
