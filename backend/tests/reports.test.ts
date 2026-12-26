import { describe, expect, it } from 'vitest';
import { addMonths, monthEnd } from '../src/lib/dates.js';
import { runUserJobs } from '../src/jobs/userJobs.js';
import { created, expenseOf, firstOf, incomeOf, newUser, today } from './helpers.js';

const last = firstOf(1);
const before = firstOf(2);

async function sample() {
  const user = await newUser();
  const add = (body: object) => created(user.post('/transactions', body));
  await add(incomeOf(user, '3000', { date: last }));
  await add(incomeOf(user, '200', { date: last, categoryId: user.category('Freelancing') }));
  await add(expenseOf(user, '600', { date: last }));
  await add(expenseOf(user, '150', { date: monthEnd(last), categoryId: user.category('Travel') }));
  await add(expenseOf(user, '50', { date: monthEnd(last), categoryId: user.category('Travel') }));
  await add(incomeOf(user, '2000', { date: before }));
  await add(expenseOf(user, '1000', { date: before }));
  return user;
}

describe('reports', () => {
  it('calculate a month from its records', async () => {
    const user = await sample();
    await created(user.post('/budgets', { month: last.slice(0, 7), totalLimit: '1000', items: [{ categoryId: user.category('Travel'), limit: '100' }] }));
    const r = (await user.get(`/reports/monthly?month=${last.slice(0, 7)}`)).body;
    expect(r.totals).toMatchObject({ income: '3200.00', expenses: '800.00', net: '2400.00', savingsRate: 75, transactionCount: 5 });
    expect(r.previous).toMatchObject({ from: before, to: monthEnd(before), totals: { income: '2000.00', expenses: '1000.00' } });
    expect(r.changes).toEqual({ income: 60, expenses: -20, net: 140 });
    expect(r.expenseCategories).toMatchObject([
      { name: 'Food and Dining', amount: '600.00', share: 75, count: 1, previousAmount: '1000.00', change: -40 },
      { name: 'Travel', amount: '200.00', share: 25, count: 2, previousAmount: '0.00', change: null },
    ]);
    expect(r.months).toHaveLength(6);
    expect(r.months.at(-1)).toMatchObject({ month: last.slice(0, 7), net: '2400.00' });
    expect(r.budgets).toMatchObject([{ spent: '800.00', status: 'WARNING', items: [{ status: 'EXCEEDED' }] }]);
    expect(r.largestExpenses.map((t: { amount: string }) => t.amount)).toEqual(['600.00', '150.00', '50.00']);
  });

  it('calculate a year and a custom range', async () => {
    const user = await sample();
    const year = Number(last.slice(0, 4));
    const annual = (await user.get(`/reports/annual?year=${year}`)).body;
    expect(annual.months).toHaveLength(12);
    const inYear = before.startsWith(String(year)) ? '5200.00' : '3200.00';
    expect(annual.totals.income).toBe(inYear);
    const custom = (await user.get(`/reports/custom?from=${before}&to=${monthEnd(last)}`)).body;
    expect(custom.totals).toMatchObject({ income: '5200.00', expenses: '1800.00', net: '3400.00' });
  });

  it('work without any records', async () => {
    const user = await newUser();
    const r = (await user.get(`/reports/monthly?month=${last.slice(0, 7)}`)).body;
    expect(r.totals).toMatchObject({ income: '0.00', expenses: '0.00', savingsRate: null, averageDailySpending: '0.00' });
    expect(r.changes).toEqual({ income: null, expenses: null, net: null });
    expect(r.expenseCategories).toEqual([]);
    const dash = (await user.get(`/dashboard?from=${last}&to=${today}`)).body;
    expect(dash).toMatchObject({ totalBalance: '0.00', totalSavings: '0.00', recentTransactions: [], budget: null, goals: [] });
    for (const format of ['pdf', 'csv']) {
      expect((await user.get(`/reports/export?format=${format}&from=${last}&to=${monthEnd(last)}`)).status).toBe(200);
    }
  });

  it('download as CSV and PDF', async () => {
    const user = await sample();
    const query = `from=${last}&to=${monthEnd(last)}`;
    const csv = await user.get(`/reports/export?format=csv&${query}`);
    expect(csv.text).toContain('Income,3200.00,2000.00,60');
    expect(csv.text).toContain('Travel,200.00,25,2,0.00,');
    const pdf = await user.get(`/reports/export?format=pdf&${query}`).buffer(true).parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c)).on('end', () => done(null, Buffer.concat(chunks)));
    });
    expect(pdf.headers['content-type']).toBe('application/pdf');
    expect(pdf.body.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('refuse ranges that make no sense', async () => {
    const user = await newUser();
    for (const q of ['from=2026-03-02&to=2026-03-01', 'from=2015-01-01&to=2026-01-01', 'from=2026-02-30&to=2026-03-01', '']) {
      expect((await user.get(`/reports/custom?${q}`)).status).toBe(422);
    }
    expect((await user.get('/reports/monthly?month=2026-00')).status).toBe(422);
  });
});

describe('dashboard', () => {
  it('follows the balance day by day', async () => {
    const user = await sample();
    const { balanceTrend, totalBalance } = (await user.get(`/dashboard?from=${last}&to=${monthEnd(last)}`)).body;
    expect(balanceTrend[0]).toEqual({ date: last, balance: '3600.00' });
    expect(balanceTrend.at(-1)).toEqual({ date: monthEnd(last), balance: '3400.00' });
    expect(totalBalance).toBe('3400.00');
  });

  it('compares a running month with the same days of the month before', async () => {
    const user = await newUser();
    const { previous, to } = (await user.get(`/dashboard?from=${firstOf(0)}&to=${monthEnd(today)}`)).body;
    expect(to).toBe(today);
    expect(previous.from).toBe(last);
    expect(previous.to <= monthEnd(last)).toBe(true);
    expect([addMonths(today, -1), monthEnd(last)]).toContain(previous.to);
  });
});

describe('monthly summary', () => {
  it('arrives once, and can be read and unread', async () => {
    const user = await sample();
    await runUserJobs(user.id);
    await runUserJobs(user.id);
    const { data, unreadCount } = (await user.get('/notifications')).body;
    expect(data).toHaveLength(1);
    expect(unreadCount).toBe(1);
    expect(data[0]).toMatchObject({ type: 'MONTHLY_SUMMARY', link: `/reports?month=${last.slice(0, 7)}` });
    expect(data[0].body).toContain('USD 3,200.00');
    expect((await user.patch(`/notifications/${data[0].id}`, { isRead: true })).body.isRead).toBe(true);
    expect((await user.get('/notifications?status=unread')).body.data).toEqual([]);
    await user.patch(`/notifications/${data[0].id}`, { isRead: false });
    expect((await user.post('/notifications/read-all')).status).toBe(204);
    expect((await user.get('/notifications')).body.unreadCount).toBe(0);
  });
});
