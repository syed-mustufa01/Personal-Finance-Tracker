import { describe, expect, it } from 'vitest';
import { created, expenseOf, newUser, thisMonth, today } from './helpers.js';

const custom = { type: 'EXPENSE', name: 'Hobbies', icon: 'camera', color: '#AA3355' };

describe('categories', () => {
  it('can be created, changed and restyled', async () => {
    const user = await newUser();
    const c = await created(user.post('/categories', custom));
    expect(c).toMatchObject({ color: '#aa3355', isDefault: false, transactionCount: 0 });
    expect((await user.patch(`/categories/${c.id}`, { name: 'Photography' })).body.name).toBe('Photography');
    expect((await user.post('/categories', { ...custom, name: 'photography' })).status).toBe(409);
    expect((await user.post('/categories', { ...custom, name: 'X', color: 'red' })).status).toBe(422);
  });

  it('protects default categories from renaming and deletion, but not from restyling', async () => {
    const user = await newUser();
    const id = user.category('Shopping');
    expect((await user.patch(`/categories/${id}`, { name: 'Shops' })).status).toBe(409);
    expect((await user.delete(`/categories/${id}`)).status).toBe(409);
    expect((await user.patch(`/categories/${id}`, { color: '#112233', icon: 'gift' })).body).toMatchObject({ color: '#112233', icon: 'gift' });
  });

  it('moves everything to "Other" when a category in use is deleted', async () => {
    const user = await newUser();
    const c = await created(user.post('/categories', custom));
    const t = await created(user.post('/transactions', expenseOf(user, '25', { categoryId: c.id })));
    await created(user.post('/recurring', { ...expenseOf(user, '8', { categoryId: c.id }), startDate: today, frequency: 'MONTHLY' }));
    await created(user.post('/budgets', { month: thisMonth, totalLimit: '100', items: [{ categoryId: c.id, limit: '20' }] }));
    expect((await user.delete(`/categories/${c.id}`)).status).toBe(204);
    expect((await user.get(`/transactions/${t.id}`)).body.category.name).toBe('Other Expenses');
    expect((await user.get('/recurring')).body[0].category.name).toBe('Other Expenses');
    const { budget } = (await user.get(`/budgets/month/${thisMonth}`)).body;
    expect(budget).toMatchObject({ items: [], spent: '33.00' });
  });

  it('can move them to a chosen category of the same type', async () => {
    const user = await newUser();
    const c = await created(user.post('/categories', custom));
    const t = await created(user.post('/transactions', expenseOf(user, '25', { categoryId: c.id })));
    expect((await user.delete(`/categories/${c.id}?moveTo=${user.category('Salary')}`)).status).toBe(422);
    expect((await user.delete(`/categories/${c.id}?moveTo=${user.category('Travel')}`)).status).toBe(204);
    expect((await user.get(`/transactions/${t.id}`)).body.category.name).toBe('Travel');
  });
});
