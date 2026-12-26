import { describe, expect, it } from 'vitest';
import { addDays, addMonths, fromDb, toDb } from '../src/lib/dates.js';
import { prisma } from '../src/lib/prisma.js';
import { runUserJobs } from '../src/jobs/userJobs.js';
import { processDueRecurring } from '../src/modules/recurring/recurring.service.js';
import { created, daysAgo, expenseOf, fieldErrors, newUser, type TestUser, today } from './helpers.js';

const schedule = (user: TestUser, extra: object = {}) => {
  const { date: _date, ...rest } = expenseOf(user, '15', { title: 'Streaming' });
  return { ...rest, frequency: 'WEEKLY', startDate: daysAgo(14), ...extra };
};
const dates = async (user: TestUser) =>
  (await user.get('/transactions?sort=date&order=asc')).body.data.map((t: { date: string }) => t.date) as string[];

describe('recurring transactions', () => {
  it('records the dates that are due and plans the next', async () => {
    const user = await newUser();
    const r = await created(user.post('/recurring', schedule(user)));
    expect(await dates(user)).toEqual([daysAgo(14), daysAgo(7), today]);
    expect(r.nextDate).toBe(addDays(today, 7));
  });

  it('never records a date twice, even when runs overlap or a finished run is repeated', async () => {
    const user = await newUser();
    const r = await created(user.post('/recurring', schedule(user)));
    const later = addDays(today, 7);
    await Promise.all([1, 2, 3].map(() => processDueRecurring(user.id, later)));
    expect(await prisma.transaction.count({ where: { recurringId: r.id } })).toBe(4);
    // As if the process had stopped after recording, before moving on.
    await prisma.recurringTransaction.update({ where: { id: r.id }, data: { occurrenceCount: 0, nextDate: toDb(daysAgo(14)) } });
    await processDueRecurring(user.id, later);
    expect(await prisma.transaction.count({ where: { recurringId: r.id } })).toBe(4);
  });

  it('refuses a second identical schedule', async () => {
    const user = await newUser();
    await created(user.post('/recurring', schedule(user)));
    const twin = await user.post('/recurring', schedule(user, { title: 'STREAMING' }));
    expect(twin.status).toBe(409);
    expect(await dates(user)).toHaveLength(3);
    await created(user.post('/recurring', schedule(user, { amount: '16' })));
  });

  it('starts from a transaction, counting the first payment once', async () => {
    const user = await newUser();
    const t = await created(user.post('/transactions', expenseOf(user, '30', { recurring: { frequency: 'MONTHLY' } })));
    expect(t.recurringId).toBeTruthy();
    expect(await dates(user)).toEqual([today]);
    expect((await user.get('/recurring')).body[0].nextDate).toBe(addMonths(today, 1));
  });

  it('stops at the end date', async () => {
    const user = await newUser();
    const r = await created(user.post('/recurring', schedule(user, { endDate: daysAgo(7) })));
    expect(r.nextDate).toBeNull();
    expect(await dates(user)).toEqual([daysAgo(14), daysAgo(7)]);
    const wrong = await user.post('/recurring', schedule(user, { title: 'B', endDate: daysAgo(20) }));
    expect(fieldErrors(wrong.body)).toEqual(['endDate']);
  });

  it('skips what falls in a pause', async () => {
    const user = await newUser();
    const r = await created(user.post('/recurring', schedule(user, { startDate: today })));
    await user.patch(`/recurring/${r.id}/status`, { isActive: false });
    await prisma.recurringTransaction.update({ where: { id: r.id }, data: { startDate: toDb(daysAgo(30)), nextDate: toDb(daysAgo(23)) } });
    await runUserJobs(user.id);
    expect(await dates(user)).toHaveLength(1);
    const resumed = await user.patch(`/recurring/${r.id}/status`, { isActive: true });
    expect(resumed.body.nextDate > today).toBe(true);
    expect(await dates(user)).toHaveLength(1);
  });

  it('applies a change to later dates only, and keeps history when deleted', async () => {
    const user = await newUser();
    const r = await created(user.post('/recurring', schedule(user)));
    const { type: _t, startDate: _s, ...rest } = schedule(user, { amount: '20', frequency: 'MONTHLY' }) as Record<string, unknown>;
    const changed = await user.put(`/recurring/${r.id}`, rest);
    expect(changed.body).toMatchObject({ amount: '20.00', nextDate: addDays(today, 7) });
    expect((await user.get('/transactions')).body.totals.expenses).toBe('45.00');
    await user.delete(`/recurring/${r.id}`);
    const kept = await prisma.transaction.findMany({ where: { userId: user.id } });
    expect(kept.map((t) => t.recurringId)).toEqual([null, null, null]);
    expect(fromDb(kept[0]!.date)).toBeTruthy();
  });

  it('reminds once about an expense that is coming up', async () => {
    const user = await newUser();
    await created(user.post('/recurring', schedule(user, { startDate: addDays(today, 2) })));
    await created(user.post('/recurring', schedule(user, { title: 'Far away', startDate: addDays(today, 9) })));
    await runUserJobs(user.id);
    await runUserJobs(user.id);
    const { data } = (await user.get('/notifications')).body;
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({ type: 'RECURRING_UPCOMING', isRead: false });
  });
});
