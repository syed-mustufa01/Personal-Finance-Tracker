import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { addDays, addMonths, monthStart, todayIn } from '../src/lib/dates.js';

export const app = createApp({ rateLimits: false });
export const today = todayIn('UTC');
export const thisMonth = today.slice(0, 7);
export const daysAgo = (n: number) => addDays(today, -n);
/** The 1st of a month, counted back from this one. The current month's 1st is never in the future. */
export const firstOf = (monthsAgo: number) => addMonths(monthStart(today), -monthsAgo);
export const PASSWORD = 'correct-horse-7';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** A signed-in browser: keeps cookies and sends the security header. */
export function client() {
  const agent = request.agent(app);
  const call = (method: Method) => (path: string, body?: object) => {
    const req = agent[method](`/api/v1${path}`).set('X-Requested-With', 'mizan');
    return body ? req.send(body) : req;
  };
  return { agent, get: call('get'), post: call('post'), put: call('put'), patch: call('patch'), delete: call('delete') };
}
export type Client = ReturnType<typeof client>;

export const uniqueEmail = () => `${randomUUID()}@test.example`;

export async function newUser(settings: object = {}) {
  const email = uniqueEmail();
  const http = client();
  const res = await http.post('/auth/register', { name: 'Test Person', email, password: PASSWORD, ...settings });
  expect(res.status).toBe(201);
  const [accounts, categories] = await Promise.all([http.get('/accounts'), http.get('/categories')]);
  const category = (name: string): string => categories.body.find((c: { name: string }) => c.name === name).id;
  return { ...http, id: res.body.id as string, email, cash: accounts.body[0].id as string, category };
}
export type TestUser = Awaited<ReturnType<typeof newUser>>;

export const expenseOf = (user: TestUser, amount: string | number, extra: object = {}) => ({
  type: 'EXPENSE',
  title: 'Groceries',
  amount,
  accountId: user.cash,
  categoryId: user.category('Food and Dining'),
  date: today,
  paymentMethod: 'CASH',
  ...extra,
});
export const incomeOf = (user: TestUser, amount: string | number, extra: object = {}) =>
  expenseOf(user, amount, { type: 'INCOME', title: 'Pay', categoryId: user.category('Salary'), ...extra });

export async function created(res: Promise<request.Response> | request.Test) {
  const { status, body } = await res;
  expect(status, JSON.stringify(body)).toBe(201);
  return body;
}

export const balanceOf = async (user: TestUser, id = user.cash) => (await user.get(`/accounts/${id}`)).body.balance as string;
export const fieldErrors = (body: { error: { details?: { path: string }[] } }) => body.error.details?.map((d) => d.path) ?? [];
