import { describe, expect, it } from 'vitest';
import { balanceOf, created, daysAgo, expenseOf, fieldErrors, incomeOf, newUser, today } from './helpers.js';

const bankOf = async (user: Awaited<ReturnType<typeof newUser>>, openingBalance = '1000') =>
  (await created(user.post('/accounts', { name: 'Bank', type: 'BANK', openingBalance }))).id as string;

describe('balances', () => {
  it('add up the opening balance, transactions, transfers and savings', async () => {
    const user = await newUser();
    const bank = await bankOf(user);
    await created(user.post('/transactions', incomeOf(user, '500', { accountId: bank })));
    await created(user.post('/transactions', expenseOf(user, '120.25', { accountId: bank })));
    await created(user.post('/transfers', { fromAccountId: bank, toAccountId: user.cash, amount: '200', date: today }));
    const goal = await created(user.post('/goals', { name: 'Laptop', targetAmount: '900' }));
    await created(user.post(`/goals/${goal.id}/contributions`, { amount: '300', date: today, accountId: bank }));
    await created(user.post(`/goals/${goal.id}/contributions`, { type: 'WITHDRAWAL', amount: '50', date: today, accountId: user.cash }));
    expect(await balanceOf(user, bank)).toBe('879.75');
    expect(await balanceOf(user)).toBe('250.00');
  });

  it('allow a credit card to start and stay below zero', async () => {
    const user = await newUser();
    const card = await created(user.post('/accounts', { name: 'Card', type: 'CREDIT_CARD', openingBalance: '-150.50' }));
    await created(user.post('/transactions', expenseOf(user, '49.50', { accountId: card.id, paymentMethod: 'CREDIT_CARD' })));
    expect(await balanceOf(user, card.id)).toBe('-200.00');
  });

  it('explain themselves line by line', async () => {
    const user = await newUser();
    const bank = await bankOf(user, '100');
    await created(user.post('/transactions', incomeOf(user, '50', { accountId: bank, date: daysAgo(2) })));
    await created(user.post('/transfers', { fromAccountId: bank, toAccountId: user.cash, amount: '30', date: daysAgo(1) }));
    const { data, meta } = (await user.get(`/accounts/${bank}/activity`)).body;
    expect(meta.total).toBe(2);
    expect(data).toMatchObject([
      { kind: 'TRANSFER_OUT', title: 'Transfer to Cash', change: '-30.00', balanceAfter: '120.00' },
      { kind: 'INCOME', change: '50.00', balanceAfter: '150.00' },
    ]);
  });
});

describe('transfers', () => {
  it('are never income or spending', async () => {
    const user = await newUser();
    const bank = await bankOf(user);
    await created(user.post('/transfers', { fromAccountId: bank, toAccountId: user.cash, amount: '400', date: today }));
    const dash = (await user.get(`/dashboard?from=${daysAgo(5)}&to=${today}`)).body;
    expect(dash.totals).toMatchObject({ income: '0.00', expenses: '0.00' });
    expect(dash.totalBalance).toBe('1000.00');
  });

  it('can be changed and deleted, and both balances follow', async () => {
    const user = await newUser();
    const bank = await bankOf(user);
    const body = { fromAccountId: bank, toAccountId: user.cash, amount: '400', date: today };
    const t = await created(user.post('/transfers', body));
    await user.put(`/transfers/${t.id}`, { ...body, amount: '100' });
    expect([await balanceOf(user, bank), await balanceOf(user)]).toEqual(['900.00', '100.00']);
    await user.delete(`/transfers/${t.id}`);
    expect([await balanceOf(user, bank), await balanceOf(user)]).toEqual(['1000.00', '0.00']);
  });

  it('need two different accounts and a positive amount', async () => {
    const user = await newUser();
    const bank = await bankOf(user);
    const same = await user.post('/transfers', { fromAccountId: bank, toAccountId: bank, amount: '1', date: today });
    expect(fieldErrors(same.body)).toEqual(['toAccountId']);
    const negative = await user.post('/transfers', { fromAccountId: bank, toAccountId: user.cash, amount: '-1', date: today });
    expect(fieldErrors(negative.body)).toEqual(['amount']);
  });
});

describe('managing accounts', () => {
  it('deletes only unused accounts, and archives the others', async () => {
    const user = await newUser();
    const bank = await bankOf(user);
    await created(user.post('/transactions', expenseOf(user, '1', { accountId: bank })));
    expect((await user.delete(`/accounts/${bank}`)).status).toBe(409);
    expect((await user.patch(`/accounts/${bank}`, { isArchived: true })).body.isArchived).toBe(true);
    const res = await user.post('/transactions', expenseOf(user, '1', { accountId: bank }));
    expect(fieldErrors(res.body)).toEqual(['accountId']);
    expect((await user.delete(`/accounts/${user.cash}`)).status).toBe(204);
  });

  it('refuses a name that is taken', async () => {
    const user = await newUser();
    expect((await user.post('/accounts', { name: 'cash', type: 'CASH' })).status).toBe(409);
  });
});
