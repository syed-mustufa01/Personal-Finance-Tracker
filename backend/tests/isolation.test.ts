import { beforeAll, describe, expect, it } from 'vitest';
import { toDb } from '../src/lib/dates.js';
import { prisma } from '../src/lib/prisma.js';
import { routeRegistry } from '../src/lib/route.js';
import { app, client, created, expenseOf, newUser, type TestUser, thisMonth, today } from './helpers.js';

let owner: TestUser;
let stranger: TestUser;
let ids: Record<string, string>;

beforeAll(async () => {
  [owner, stranger] = await Promise.all([newUser(), newUser()]);
  const bank = await created(owner.post('/accounts', { name: 'Bank', type: 'BANK', openingBalance: '777' }));
  const t = await created(owner.post('/transactions', expenseOf(owner, '50')));
  const r = await created(owner.post('/recurring', { ...expenseOf(owner, '5', { title: 'Sub' }), startDate: today, frequency: 'MONTHLY' }));
  const tr = await created(owner.post('/transfers', { fromAccountId: bank.id, toAccountId: owner.cash, amount: '7', date: today }));
  const goal = await created(owner.post('/goals', { name: 'Trip', targetAmount: '10' }));
  const withMoney = await created(owner.post(`/goals/${goal.id}/contributions`, { amount: '10', date: today, accountId: bank.id }));
  const budget = await created(owner.post('/budgets', { month: thisMonth, totalLimit: '10' }));
  const category = await created(owner.post('/categories', { type: 'EXPENSE', name: 'Mine', icon: 'gift', color: '#112233' }));
  const notification = (await owner.get('/notifications')).body.data[0];
  const session = (await owner.get('/auth/sessions')).body[0];
  ids = {
    accounts: bank.id, transactions: t.id, recurring: r.id, transfers: tr.id, goals: goal.id, contributionId: withMoney.contributions[0].id,
    budgets: budget.id, categories: category.id, notifications: notification.id, sessions: session.id,
  };
});

const bodies = (user: TestUser): Record<string, object> => ({
  'put /transactions/:id': expenseOf(user, '1'),
  'put /recurring/:id': { ...expenseOf(user, '1'), frequency: 'WEEKLY' },
  'patch /recurring/:id/status': { isActive: false },
  'put /transfers/:id': { fromAccountId: user.cash, toAccountId: '7b0c1f6e-6c1b-4a53-9f58-0d9f3b6f0a11', amount: '1', date: today },
  'patch /accounts/:id': { name: 'Taken over' },
  'patch /categories/:id': { color: '#000000' },
  'put /budgets/:id': { totalLimit: '1' },
  'put /goals/:id': { name: 'Taken over', targetAmount: '1' },
  'patch /goals/:id/status': { status: 'COMPLETED' },
  'post /goals/:id/contributions': { amount: '1', date: today },
  'patch /notifications/:id': { isRead: true },
});

describe('user isolation', () => {
  // Reads the list of real routes, so an endpoint added later is covered without editing this test.
  const withId = () => [...routeRegistry.values()].filter((d) => d.path.includes(':id'));

  it('covers every endpoint that takes an id', () => {
    expect(app).toBeDefined();
    expect(withId().length).toBeGreaterThanOrEqual(20);
  });

  it('answers 404 for every record of someone else, and changes nothing', async () => {
    const snapshot = async () => (await owner.get('/users/me/export')).body;
    const { exportedAt: _a, ...beforeData } = await snapshot();
    for (const def of withId()) {
      const key = `${def.method} ${def.path}`;
      const resource = def.path.split('/').at(def.path.startsWith('/auth') ? 2 : 1)!;
      const path = def.path.replace(':id', ids[resource]!).replace(':contributionId', ids.contributionId!);
      const res = await stranger[def.method](path, bodies(stranger)[key]);
      expect(res.status, key).toBe(404);
    }
    const { exportedAt: _b, ...afterData } = await snapshot();
    expect(afterData).toEqual(beforeData);
  });

  it('refuses to use another person\'s account or category in your own records', async () => {
    const cases: [string, object][] = [
      ['/transactions', expenseOf(stranger, '1', { accountId: ids.accounts })],
      ['/transactions', expenseOf(stranger, '1', { categoryId: ids.categories })],
      ['/recurring', { ...expenseOf(stranger, '1', { accountId: ids.accounts }), startDate: today, frequency: 'DAILY' }],
      ['/transfers', { fromAccountId: ids.accounts, toAccountId: stranger.cash, amount: '100', date: today }],
      ['/budgets', { month: thisMonth, totalLimit: '10', items: [{ categoryId: ids.categories, limit: '1' }] }],
    ];
    for (const [path, body] of cases) expect((await stranger.post(path, body)).status, path).toBe(422);
    const goal = await created(stranger.post('/goals', { name: 'G', targetAmount: '5' }));
    expect((await stranger.post(`/goals/${goal.id}/contributions`, { amount: '1', date: today, accountId: ids.accounts })).status).toBe(422);
  });

  it('shows none of it in lists, reports, filters or exports', async () => {
    const other = await newUser();
    expect((await other.get(`/transactions?accountId=${ids.accounts}`)).body.meta.total).toBe(0);
    expect((await other.get('/recurring')).body).toEqual([]);
    expect((await other.get('/notifications')).body.data).toEqual([]);
    expect((await other.get(`/dashboard?from=${today}&to=${today}`)).body).toMatchObject({ totalBalance: '0.00', totalSavings: '0.00' });
    expect((await other.get('/users/me/export')).body).toMatchObject({ transactions: [], budgets: [], savingsGoals: [], transfers: [] });
  });

  it('is also enforced by the database itself', async () => {
    const row = {
      userId: stranger.id, type: 'EXPENSE' as const, title: 'x', amount: '1', date: toDb(today), paymentMethod: 'CASH' as const,
      categoryId: stranger.category('Shopping'), accountId: ids.accounts!,
    };
    await expect(prisma.transaction.create({ data: row })).rejects.toThrow();
    await expect(prisma.transaction.create({ data: { ...row, accountId: stranger.cash, categoryId: stranger.category('Salary') } })).rejects.toThrow();
    await expect(prisma.transaction.create({ data: { ...row, accountId: stranger.cash, amount: '-1' } })).rejects.toThrow();
  });

  it('needs a session for every endpoint that is not public', async () => {
    const visitor = client();
    for (const def of routeRegistry.values()) {
      if (def.public) continue;
      const path = def.path.replace(/:\w+/g, 'x');
      expect((await visitor[def.method](path)).status, `${def.method} ${def.path}`).toBe(401);
    }
  });
});
