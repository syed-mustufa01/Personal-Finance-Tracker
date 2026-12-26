import { describe, expect, it } from 'vitest';
import { dec } from '../src/lib/money.js';
import { monthlyNeeded } from '../src/modules/goals/goals.service.js';
import { balanceOf, created, daysAgo, fieldErrors, incomeOf, newUser, today } from './helpers.js';

describe('monthly amount needed', () => {
  it.each([
    ['100', '2026-03-15', '2026-01-10', '33.34'],
    ['100', '2026-01-31', '2026-01-10', '100.00'],
    ['100', '2025-06-01', '2026-01-10', '100.00'],
    ['0', '2026-03-15', '2026-01-10', null],
    ['100', null, '2026-01-10', null],
  ])('%s by %s, seen from %s, is %s', (left, date, now, expected) => expect(monthlyNeeded(dec(left), date, now)).toBe(expected));
});

describe('savings goals', () => {
  const setup = async (targetAmount = '1000') => {
    const user = await newUser();
    await created(user.post('/transactions', incomeOf(user, '2000')));
    const goal = await created(user.post('/goals', { name: 'Emergency Fund', targetAmount }));
    const add = (amount: string, extra: object = {}) =>
      user.post(`/goals/${goal.id}/contributions`, { amount, date: today, accountId: user.cash, ...extra });
    return { user, goal, add };
  };

  it('tracks progress and moves money out of the account without counting it as spending', async () => {
    const { user, add } = await setup();
    const goal = await created(add('250.50'));
    expect(goal).toMatchObject({ saved: '250.50', remaining: '749.50', percent: 25.1, status: 'ACTIVE' });
    expect(await balanceOf(user)).toBe('1749.50');
    const dash = (await user.get(`/dashboard?from=${daysAgo(3)}&to=${today}`)).body;
    expect(dash).toMatchObject({ totalBalance: '1749.50', totalSavings: '250.50', totals: { income: '2000.00', expenses: '0.00' } });
    const report = (await user.get(`/reports/custom?from=${daysAgo(3)}&to=${today}`)).body;
    expect(report.totals).toMatchObject({ expenses: '0.00', movedToSavings: '250.50', savingsRate: 100 });
  });

  it('leaves accounts alone when the money came from elsewhere', async () => {
    const { user, add } = await setup();
    await created(add('100', { accountId: null }));
    expect(await balanceOf(user)).toBe('2000.00');
  });

  it('never lets more out than was saved, even at the same moment', async () => {
    const { user, goal, add } = await setup();
    await created(add('100'));
    expect(fieldErrors((await add('100.01', { type: 'WITHDRAWAL' })).body)).toEqual(['amount']);
    const both = await Promise.all([add('70', { type: 'WITHDRAWAL' }), add('70', { type: 'WITHDRAWAL' })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 422]);
    const { contributions, saved } = (await user.get(`/goals/${goal.id}`)).body;
    expect(saved).toBe('30.00');
    const deposit = contributions.find((c: { type: string }) => c.type === 'DEPOSIT');
    expect((await user.delete(`/goals/${goal.id}/contributions/${deposit.id}`)).status).toBe(409);
  });

  it('announces a reached goal once, then lets it be completed and reopened', async () => {
    const { user, goal, add } = await setup('200');
    await created(add('200'));
    await created(add('10'));
    const { data } = (await user.get('/notifications')).body;
    expect(data.map((n: { type: string }) => n.type)).toEqual(['GOAL_ACHIEVED']);
    const done = await user.patch(`/goals/${goal.id}/status`, { status: 'COMPLETED' });
    expect(done.body).toMatchObject({ status: 'COMPLETED', remaining: '0.00', percent: 105 });
    expect((await add('5')).status).toBe(409);
    await user.patch(`/goals/${goal.id}/status`, { status: 'ACTIVE' });
    await created(add('5'));
  });

  it('returns the money to the account when a goal is deleted', async () => {
    const { user, goal, add } = await setup();
    await created(add('500'));
    await user.delete(`/goals/${goal.id}`);
    expect(await balanceOf(user)).toBe('2000.00');
  });

  it('refuses bad targets', async () => {
    const user = await newUser();
    const bad = async (body: object) => fieldErrors((await user.post('/goals', { name: 'X', targetAmount: '1', ...body })).body);
    expect(await bad({ targetAmount: '-1' })).toEqual(['targetAmount']);
    expect(await bad({ targetDate: daysAgo(1) })).toEqual(['targetDate']);
    expect(await bad({ name: '' })).toEqual(['name']);
  });
});
