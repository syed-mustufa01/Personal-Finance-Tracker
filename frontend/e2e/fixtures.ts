import { randomUUID } from 'node:crypto';
import { type APIRequestContext, type Page, test as base, expect } from '@playwright/test';

export const PASSWORD = 'river-stone-42';
export const newEmail = () => `e2e-${randomUUID()}@mizan.example`;
export const today = () => new Date().toISOString().slice(0, 10);

/** Calls the API as the signed-in user, to prepare data that a test is not about. */
export class Api {
  constructor(private request: APIRequestContext) {}

  async send<T = never>(method: 'get' | 'post' | 'put', path: string, data?: unknown): Promise<T> {
    const res = await this.request[method](`/api/v1${path}`, { data, headers: { 'X-Requested-With': 'mizan' } });
    expect(res.ok(), `${method} ${path}: ${await res.text()}`).toBe(true);
    return (await res.json()) as T;
  }

  async categoryId(name: string) {
    const list = await this.send<{ id: string; name: string }[]>('get', '/categories');
    return list.find((c) => c.name === name)!.id;
  }

  async accountId(name = 'Cash') {
    const list = await this.send<{ id: string; name: string }[]>('get', '/accounts');
    return list.find((a) => a.name === name)!.id;
  }

  async addTransaction(title: string, amount: string, category: string, type: 'INCOME' | 'EXPENSE' = 'EXPENSE', date = today()) {
    await this.send('post', '/transactions', {
      type, title, amount, date, categoryId: await this.categoryId(category), accountId: await this.accountId(), paymentMethod: 'CASH',
    });
  }
}

export interface Signed {
  page: Page;
  api: Api;
  email: string;
}

/** `signed` is a page of a new user, already signed in. Any error on the page fails the test. */
export const test = base.extend<{ signed: Signed; pageErrors: string[] }>({
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        // The browser logs every refused request. Tests that cause one check the message on the page.
        if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) errors.push(m.text());
      });
      await use(errors);
      expect(errors, 'errors in the browser console').toEqual([]);
    },
    { auto: true },
  ],
  signed: async ({ page }, use) => {
    const email = newEmail();
    const api = new Api(page.request);
    await api.send('post', '/auth/register', { name: 'Test Person', email, password: PASSWORD, currency: 'USD', timezone: 'UTC' });
    await page.addInitScript(() => localStorage.setItem('mizan:signed-in', 'true'));
    await use({ page, api, email });
  },
});

export { expect };

/** Picks an entry from one of the app's select boxes. */
export async function choose(page: Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click();
  await page.getByRole('option', { name: option }).click();
}

export const toast = (page: Page, text: string) => expect(page.getByText(text, { exact: true })).toBeVisible();
