import { describe, expect, it } from 'vitest';
import { budgetStatus } from '../src/modules/budgets/budgetMath.js';
import { dec } from '../src/lib/money.js';
import { created, expenseOf, fieldErrors, firstOf, incomeOf, newUser, type TestUser, thisMonth } from './helpers.js';

const current = async (user: TestUser) => (await user.get(`/budgets/month/${thisMonth}`)).body.budget;
const alerts = async (user: TestUser) =>
  (await user.get('/notifications')).body.data.map((n: { type: string; title: string }) => n.type).sort() as string[];

describe('budget status', () => {
  it.each([
    ['0', 'ON_TRACK'], ['79.99', 'ON_TRACK'], ['80', 'WARNING'], ['100', 'WARNING'], ['100.01', 'EXCEEDED'],
  ])('%s of 100 is %s', (spent, status) => expect(budgetStatus(dec(spent), dec(100))).toBe(status));
});

describe('budgets', () => {
  it('compares limits with actual spending of that month only', async () => {
    const user = await newUser();
    await created(user.post('/transactions', expenseOf(user, '40.50')));
    await created(user.post('/transactions', expenseOf(user, '10', { categoryId: user.category('Travel') })));
    await created(user.post('/transactions', expenseOf(user, '999', { date: firstOf(1) })));
    await created(user.post('/transactions', incomeOf(user, '5000')));
    const budget = await created(
      user.post('/budgets', { month: thisMonth, totalLimit: '200', items: [{ categoryId: user.category('Food and Dining'), limit: '100' }] }),
    );
    expect(budget).toMatchObject({
      spent: '50.50', remaining: '149.50', percentUsed: 25.3, allocated: '100.00', otherSpending: '10.00', status: 'ON_TRACK',
      items: [{ limit: '100.00', spent: '40.50', remaining: '59.50', percentUsed: 40.5 }],
    });
  });

  it('warns at 80%, alerts when exceeded, and takes back what is no longer true', async () => {
    const user = await newUser();
    await created(user.post('/budgets', { month: thisMonth, totalLimit: '1000', items: [{ categoryId: user.category('Food and Dining'), limit: '100' }] }));
    await created(user.post('/transactions', expenseOf(user, '79.99')));
    expect(await alerts(user)).toEqual([]);
    await created(user.post('/transactions', expenseOf(user, '0.01')));
    await created(user.post('/transactions', expenseOf(user, '5')));
    expect(await alerts(user)).toEqual(['BUDGET_WARNING']);
    const big = await created(user.post('/transactions', expenseOf(user, '15.01')));
    expect(await alerts(user)).toEqual(['BUDGET_EXCEEDED']);
    expect((await current(user)).items[0]).toMatchObject({ remaining: '-0.01', status: 'EXCEEDED' });
    await user.delete(`/transactions/${big.id}`);
    expect(await alerts(user)).toEqual(['BUDGET_WARNING']);
  });

  it('stays silent when budget alerts are off', async () => {
    const user = await newUser();
    await user.patch('/settings', { notifyBudgets: false });
    await created(user.post('/budgets', { month: thisMonth, totalLimit: '10' }));
    await created(user.post('/transactions', expenseOf(user, '50')));
    expect(await alerts(user)).toEqual([]);
  });

  it('changes, lists and deletes', async () => {
    const user = await newUser();
    const food = user.category('Food and Dining');
    const older = await created(user.post('/budgets', { month: firstOf(2).slice(0, 7), totalLimit: '300', items: [{ categoryId: food, limit: '120' }] }));
    const copied = await created(user.post(`/budgets/month/${thisMonth}/copy-previous`));
    expect(copied).toMatchObject({ month: thisMonth, limit: '300.00', items: [{ limit: '120.00' }] });
    expect((await user.post(`/budgets/month/${thisMonth}/copy-previous`)).status).toBe(409);
    const changed = await user.put(`/budgets/${copied.id}`, { totalLimit: '400', items: [{ categoryId: user.category('Travel'), limit: '50' }] });
    expect(changed.body).toMatchObject({ limit: '400.00', items: [{ category: { name: 'Travel' } }] });
    expect((await user.get('/budgets')).body.map((b: { month: string }) => b.month)).toEqual([thisMonth, older.month]);
    expect((await user.delete(`/budgets/${copied.id}`)).status).toBe(204);
    expect(await current(user)).toBeNull();
  });

  it('refuses limits that do not fit together', async () => {
    const user = await newUser();
    const [food, salary] = [user.category('Food and Dining'), user.category('Salary')];
    const tryItems = async (items: object[], totalLimit = '100') =>
      fieldErrors((await user.post('/budgets', { month: thisMonth, totalLimit, items })).body);
    expect(await tryItems([{ categoryId: food, limit: '150' }])).toEqual(['totalLimit']);
    expect(await tryItems([{ categoryId: food, limit: '10' }, { categoryId: food, limit: '10' }])).toEqual(['items']);
    expect(await tryItems([{ categoryId: salary, limit: '10' }])).toEqual(['items']);
    expect(await tryItems([{ categoryId: food, limit: '-1' }])).toEqual(['items.0.limit']);
    expect((await user.post('/budgets', { month: '2026-13', totalLimit: '1' })).status).toBe(422);
    await created(user.post('/budgets', { month: thisMonth, totalLimit: '1' }));
    expect((await user.post('/budgets', { month: thisMonth, totalLimit: '1' })).status).toBe(409);
  });
});
