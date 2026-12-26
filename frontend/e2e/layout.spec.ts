import type { Page } from '@playwright/test';
import { expect, test, today } from './fixtures';

const PAGES = ['/dashboard', '/transactions', '/income', '/expenses', '/recurring', '/budgets', '/goals', '/accounts', '/categories', '/reports', '/notifications', '/profile', '/settings'];
const SIZES = { phone: { width: 360, height: 740 }, tablet: { width: 820, height: 1100 }, laptop: { width: 1280, height: 800 } };

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const [name, viewport] of Object.entries(SIZES)) {
  test(`no page scrolls sideways on a ${name}`, async ({ signed: { page, api } }) => {
    test.slow();
    // Long names and large amounts are what breaks a layout.
    await api.addTransaction('A rather long title for an unusually expensive consultation', '123456789.99', 'Healthcare');
    await api.send('post', '/accounts', { name: 'Shared household checking account', type: 'BANK', openingBalance: '-98765432.10', color: '#2563eb' });
    await api.send('post', '/goals', { name: 'A house with a garden near the sea', targetAmount: '999999999.99', targetDate: null, icon: 'house', color: '#1e3a8a' });
    await api.send('post', '/budgets', { month: today().slice(0, 7), totalLimit: '100000000.00', items: [{ categoryId: await api.categoryId('Healthcare'), limit: '90000000.00' }] });
    await page.setViewportSize(viewport);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.waitForLoadState('networkidle');
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
  });

  test(`the public pages fit a ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of ['/', '/login', '/register', '/forgot-password', '/reset-password', '/nothing-here']) {
      await page.goto(path);
      await expect(page.getByRole('heading').first()).toBeVisible();
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
  });
}

test('the sidebar collapses on a laptop and gives way to a bar on a phone', async ({ signed: { page } }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Collapse' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand' })).toBeVisible();
  await page.setViewportSize(SIZES.phone);
  await expect(page.getByRole('navigation', { name: 'Shortcuts' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('link', { name: 'Savings goals' }).click();
  await expect(page).toHaveURL(/\/goals$/);
});

test('a transaction can be added with the keyboard alone', async ({ signed: { page } }) => {
  await page.goto('/transactions');
  const add = page.getByRole('button', { name: 'Add transaction' }).first();
  await add.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').focus();
  await page.keyboard.type('Coffee');
  await page.keyboard.press('Tab');
  await page.keyboard.type('4.50');
  await dialog.getByLabel('Category').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Food');
  await page.keyboard.press('Enter');
  await dialog.getByLabel('Title').focus();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Coffee/ })).toContainText('$4.50');
  await expect(add).toBeFocused();
});
