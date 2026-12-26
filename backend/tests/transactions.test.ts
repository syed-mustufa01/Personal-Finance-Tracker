import { describe, expect, it } from 'vitest';
import { addDays } from '../src/lib/dates.js';
import { balanceOf, client, created, daysAgo, expenseOf, fieldErrors, incomeOf, newUser, today } from './helpers.js';

describe('creating, changing and deleting', () => {
  it('keeps the balance right through the whole life of a transaction', async () => {
    const user = await newUser();
    await created(user.post('/transactions', incomeOf(user, '1000.10')));
    const expense = await created(user.post('/transactions', expenseOf(user, '250.35', { notes: 'weekly shop' })));
    expect(expense).toMatchObject({ amount: '250.35', date: today, notes: 'weekly shop', category: { name: 'Food and Dining' }, recurringId: null });
    expect(await balanceOf(user)).toBe('749.75');

    const changed = await user.put(`/transactions/${expense.id}`, expenseOf(user, '100', { title: 'Smaller shop' }));
    expect(changed.body).toMatchObject({ title: 'Smaller shop', amount: '100.00', notes: null });
    expect(await balanceOf(user)).toBe('900.10');

    expect((await user.delete(`/transactions/${expense.id}`)).status).toBe(204);
    expect((await user.get(`/transactions/${expense.id}`)).status).toBe(404);
    expect(await balanceOf(user)).toBe('1000.10');
  });

  it('adds up cents exactly', async () => {
    const user = await newUser();
    for (let i = 0; i < 10; i++) await created(user.post('/transactions', incomeOf(user, '0.10')));
    expect(await balanceOf(user)).toBe('1.00');
    expect((await user.get('/transactions')).body.totals.income).toBe('1.00');
  });

  it('turns an expense into income only with an income category', async () => {
    const user = await newUser();
    const { id } = await created(user.post('/transactions', expenseOf(user, '5')));
    const wrong = await user.put(`/transactions/${id}`, expenseOf(user, '5', { type: 'INCOME' }));
    expect(fieldErrors(wrong.body)).toEqual(['categoryId']);
    expect((await user.put(`/transactions/${id}`, incomeOf(user, '5'))).body.type).toBe('INCOME');
  });
});

describe('validation', () => {
  it.each([
    ['a negative amount', { amount: '-5' }, 'amount'],
    ['zero', { amount: 0 }, 'amount'],
    ['three decimals', { amount: '1.005' }, 'amount'],
    ['an amount too large to store', { amount: '1234567890123' }, 'amount'],
    ['exponent notation', { amount: '1e5' }, 'amount'],
    ['text as an amount', { amount: 'ten' }, 'amount'],
    ['a date that does not exist', { date: '2026-02-30' }, 'date'],
    ['another date format', { date: '26/12/2026' }, 'date'],
    ['a date in the future', { date: addDays(today, 1) }, 'date'],
    ['a blank title', { title: '  ' }, 'title'],
    ['a title that is too long', { title: 'x'.repeat(121) }, 'title'],
    ['an unknown payment method', { paymentMethod: 'BARTER' }, 'paymentMethod'],
    ['an unknown type', { type: 'GIFT' }, 'type'],
    ['a category that does not exist', { categoryId: '7b0c1f6e-6c1b-4a53-9f58-0d9f3b6f0a11' }, 'categoryId'],
    ['a missing account', { accountId: undefined }, 'accountId'],
  ])('refuses %s', async (_label, change, field) => {
    const user = await newUser();
    const res = await user.post('/transactions', expenseOf(user, '10', change));
    expect(res.status).toBe(422);
    expect(fieldErrors(res.body)).toContain(field);
    expect((await user.get('/transactions')).body.meta.total).toBe(0);
  });

  it('answers broken JSON and bad ids with clear errors', async () => {
    const user = await newUser();
    const broken = await user.agent.post('/api/v1/transactions').set('X-Requested-With', 'mizan').type('json').send('{"title":');
    expect(broken.status).toBe(400);
    expect((await user.get('/transactions/not-an-id')).status).toBe(422);
    expect((await client().get('/nothing-here')).status).toBe(404);
  });

  it('ignores fields that are not part of the request', async () => {
    const [user, other] = await Promise.all([newUser(), newUser()]);
    await created(user.post('/transactions', expenseOf(user, '10', { userId: other.id, id: other.id })));
    expect((await other.get('/transactions')).body.meta.total).toBe(0);
  });
});

describe('finding transactions', () => {
  async function sample() {
    const user = await newUser();
    const add = (body: object) => created(user.post('/transactions', body));
    await add(incomeOf(user, '500', { title: 'Salary', date: daysAgo(10) }));
    await add(expenseOf(user, '20', { title: 'Bus pass', date: daysAgo(5), categoryId: user.category('Transportation'), paymentMethod: 'DEBIT_CARD' }));
    await add(expenseOf(user, '80', { title: 'Groceries', date: daysAgo(3), notes: '50% off cheese' }));
    await add(expenseOf(user, '35', { title: 'Lunch', date: daysAgo(1) }));
    const titles = async (query: string) => (await user.get(`/transactions?${query}`)).body.data.map((t: { title: string }) => t.title);
    return { user, titles };
  }

  it('filters, searches and sorts', async () => {
    const { user, titles } = await sample();
    expect(await titles('')).toEqual(['Lunch', 'Groceries', 'Bus pass', 'Salary']);
    expect(await titles('type=INCOME')).toEqual(['Salary']);
    expect(await titles(`from=${daysAgo(5)}&to=${daysAgo(3)}`)).toEqual(['Groceries', 'Bus pass']);
    expect(await titles('minAmount=30&maxAmount=80')).toEqual(['Lunch', 'Groceries']);
    expect(await titles(`categoryIds=${user.category('Transportation')},${user.category('Salary')}`)).toEqual(['Bus pass', 'Salary']);
    expect(await titles('paymentMethod=DEBIT_CARD')).toEqual(['Bus pass']);
    expect(await titles('search=TRANSPORT')).toEqual(['Bus pass']);
    expect(await titles('sort=amount&order=asc')).toEqual(['Bus pass', 'Lunch', 'Groceries', 'Salary']);
    expect(await titles('sort=title&order=asc')).toEqual(['Bus pass', 'Groceries', 'Lunch', 'Salary']);
  });

  it('treats special characters in a search as text', async () => {
    const { titles } = await sample();
    expect(await titles('search=50%25')).toEqual(['Groceries']);
    expect(await titles('search=%25')).toEqual(['Groceries']);
    expect(await titles('search=_')).toEqual([]);
    expect(await titles(`search=${encodeURIComponent("'; DROP TABLE transactions; --")}`)).toEqual([]);
    expect(await titles('')).toHaveLength(4);
  });

  it('pages through results with totals over all of them', async () => {
    const { user } = await sample();
    const page = (await user.get('/transactions?pageSize=3&page=2')).body;
    expect(page.data).toHaveLength(1);
    expect(page.meta).toEqual({ page: 2, pageSize: 3, total: 4, totalPages: 2 });
    expect(page.totals).toEqual({ income: '500.00', expenses: '135.00' });
  });

  it('refuses ranges the wrong way round', async () => {
    const { user } = await sample();
    expect((await user.get(`/transactions?from=${today}&to=${daysAgo(1)}`)).status).toBe(422);
    expect((await user.get('/transactions?minAmount=9&maxAmount=1')).status).toBe(422);
    expect((await user.get('/transactions?pageSize=5000')).status).toBe(422);
  });

  it('exports what the filters show, safe to open in a spreadsheet', async () => {
    const { user } = await sample();
    await created(user.post('/transactions', expenseOf(user, '7', { title: '=HYPERLINK("http://evil.example")', notes: 'a, "b"' })));
    const res = await user.get('/transactions/export?type=EXPENSE');
    expect(res.headers['content-type']).toContain('text/csv');
    const lines = res.text.trim().split('\r\n');
    expect(lines).toHaveLength(5);
    expect(lines[0]).toContain('Amount (USD)');
    expect(lines[1]).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
    expect(lines[1]).toContain('"a, ""b"""');
    expect(res.text).not.toContain('Salary');
  });
});
