import { readFile } from 'node:fs/promises';
import { choose, expect, test, toast, today } from './fixtures';

test('a transaction is added, edited and deleted, and the balance follows', async ({ signed: { page } }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Add transaction' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Add transaction' }).click();
  await expect(dialog.getByText('Give it a title')).toBeVisible();
  await expect(dialog.getByText('Enter an amount', { exact: true })).toBeVisible();

  await dialog.getByLabel('Title').fill('Weekly groceries');
  await dialog.getByLabel('Amount').fill('-5');
  await expect(dialog.getByText('The amount must be greater than zero')).toBeVisible();
  await dialog.getByLabel('Amount').fill('64.20');
  await choose(page, 'Category', 'Food and Dining');
  await dialog.getByRole('button', { name: 'Add transaction' }).click();
  await toast(page, 'Transaction added');
  await expect(page.getByText('-$64.20').first()).toBeVisible();

  await page.goto('/transactions');
  await page.getByRole('button', { name: 'Actions for Weekly groceries' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await dialog.getByLabel('Amount').fill('70.05');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await toast(page, 'Transaction updated');
  await expect(page.getByRole('row', { name: /Weekly groceries/ })).toContainText('$70.05');

  await page.getByRole('button', { name: 'Actions for Weekly groceries' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Delete transaction' }).click();
  await expect(page.getByText('Nothing here yet')).toBeVisible();
});

test('the list is searched, filtered, sorted and exported', async ({ signed: { page, api } }) => {
  await api.addTransaction('Monthly salary', '3000.00', 'Salary', 'INCOME');
  await api.addTransaction('Train ticket', '18.40', 'Transportation');
  await api.addTransaction('Dinner out', '42.00', 'Food and Dining');
  await page.goto('/transactions');
  const rows = page.getByRole('row').filter({ hasText: '$' });
  await expect(rows).toHaveCount(3);

  await page.getByRole('button', { name: 'Amount' }).click();
  await expect(rows.first()).toContainText('Monthly salary');
  await page.getByRole('tab', { name: 'Expenses' }).click();
  await expect(rows).toHaveCount(2);
  await page.getByLabel('Search transactions').fill('train');
  await expect(rows).toHaveCount(1);

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export CSV' }).click()]);
  const csv = await readFile(await file.path(), 'utf8');
  expect(csv).toContain('Train ticket');
  expect(csv).not.toContain('Dinner out');

  await page.getByLabel('Search transactions').fill('nothing like this');
  await expect(page.getByText('No transactions match')).toBeVisible();
  await page.getByRole('button', { name: 'Clear search and filters' }).click();
  await expect(rows).toHaveCount(3);
});

test('a budget warns near its limit and alerts above it', async ({ signed: { page, api } }) => {
  await page.goto('/budgets');
  await page.getByRole('button', { name: 'Create budget' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Total for the month').fill('500');
  await dialog.getByRole('button', { name: 'Add a category limit' }).click();
  await page.getByRole('menuitem', { name: 'Shopping' }).click();
  await dialog.getByLabel('Limit for Shopping').fill('600');
  await dialog.getByRole('button', { name: 'Create budget' }).click();
  await expect(dialog.getByText(/more than the total/)).toBeVisible();
  await dialog.getByLabel('Limit for Shopping').fill('100');
  await dialog.getByRole('button', { name: 'Create budget' }).click();
  await expect(page.getByText('$100.00 left')).toBeVisible();

  await api.addTransaction('Shoes', '85.00', 'Shopping');
  await page.reload();
  await expect(page.getByText('Near limit')).toBeVisible();
  await api.addTransaction('Scarf', '25.00', 'Shopping');
  await page.reload();
  await expect(page.getByText('Over budget', { exact: true })).toBeVisible();
  await expect(page.getByText('$10.00 over')).toBeVisible();

  await page.goto('/notifications');
  await expect(page.getByText('Your Shopping budget is over its limit')).toBeVisible();
  await page.getByRole('button', { name: 'Mark all read' }).click();
  await expect(page.getByText('You are up to date.')).toBeVisible();
});

test('transfers and savings move money without counting as income or spending', async ({ signed: { page, api } }) => {
  await api.addTransaction('Monthly salary', '1000.00', 'Salary', 'INCOME');
  await page.goto('/accounts');
  await page.getByRole('button', { name: 'Add account' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Savings bank');
  await dialog.getByLabel('Opening balance').fill('200');
  await dialog.getByRole('button', { name: 'Add account' }).click();
  await expect(page.getByRole('button', { name: 'Savings bank', exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Transfer', exact: true }).click();
  await choose(page, 'From', 'Cash');
  await choose(page, 'To', 'Savings bank');
  await dialog.getByLabel('Amount').fill('300');
  await dialog.getByRole('button', { name: 'Move money' }).click();
  await expect(page.getByRole('region', { name: 'Your accounts' }).getByText('$500.00')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your accounts' }).getByText('$700.00')).toBeVisible();

  await page.goto('/goals');
  await page.getByRole('button', { name: 'New goal' }).first().click();
  await dialog.getByRole('button', { name: 'Vacation' }).click();
  await dialog.getByLabel('Target amount').fill('250');
  await dialog.getByRole('button', { name: 'Create goal' }).click();
  await page.getByRole('button', { name: 'Add money to Vacation' }).click();
  await dialog.getByLabel('Amount').fill('250');
  await choose(page, 'From account', 'Cash');
  await dialog.getByRole('button', { name: 'Add to goal' }).click();
  await toast(page, 'Contribution added');
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Complete', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Completed' }).getByText('Vacation')).toBeVisible();

  await page.goto('/reports');
  const summary = page.getByRole('region', { name: 'Summary' });
  await expect(summary).toContainText('Income$1,000.00');
  await expect(summary).toContainText('Expenses$0.00');
  await expect(summary).toContainText('moved $250.00 to savings goals');
});

test('a recurring expense is scheduled and paused', async ({ signed: { page } }) => {
  await page.goto('/recurring');
  await page.getByRole('button', { name: 'New schedule' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Title').fill('Gym membership');
  await dialog.getByLabel('Amount').fill('39');
  await choose(page, 'Category', 'Healthcare');
  await dialog.locator('button[type=submit]').click();
  await expect(page.getByText('Gym membership')).toBeVisible();
  // The first one is due today, so it is recorded at once.
  await page.goto('/expenses');
  await expect(page.getByRole('row', { name: /Gym membership/ })).toContainText('$39.00');
  await page.goto('/recurring');
  await page.getByRole('button', { name: 'Actions for Gym membership' }).click();
  await page.getByRole('menuitem', { name: 'Pause' }).click();
  await expect(page.getByText('Paused', { exact: true })).toBeVisible();
});

test('a category in use can only be deleted by moving its transactions', async ({ signed: { page, api } }) => {
  await page.goto('/categories');
  await page.getByRole('button', { name: 'New category' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Pet care');
  await dialog.locator('button[type=submit]').click();
  await expect(page.getByText('Pet care', { exact: true })).toBeVisible();
  await api.addTransaction('Cat food', '12.00', 'Pet care');
  await page.reload();
  await page.getByRole('button', { name: 'Delete Pet care' }).click();
  await choose(page, 'Move them to', 'Shopping');
  await page.getByRole('alertdialog').getByRole('button', { name: /Delete/ }).click();
  await expect(page.getByText('Pet care', { exact: true })).toBeHidden();
  await page.goto('/transactions');
  await expect(page.getByRole('row', { name: /Cat food/ })).toContainText('Shopping');
});

test('reports download as PDF and CSV', async ({ signed: { page, api } }) => {
  await api.addTransaction('Dinner out', '42.00', 'Food and Dining');
  await page.goto('/reports');
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()]);
  expect((await readFile(await pdf.path())).subarray(0, 5).toString()).toBe('%PDF-');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV' }).click()]);
  expect(await readFile(await csv.path(), 'utf8')).toContain('42.00');
  await page.getByRole('tab', { name: 'Year' }).click();
  await expect(page.getByRole('region', { name: 'Summary' })).toContainText('$42.00');
});

test('settings change the currency, the dates, the theme and the picture', async ({ signed: { page, api } }) => {
  await api.addTransaction('Dinner out', '42.00', 'Food and Dining');
  await page.goto('/settings');
  await choose(page, 'Currency', 'GBP');
  await toast(page, 'Saved');
  await choose(page, 'Date format', today());
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);

  const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.getByLabel('Profile picture').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: pixel });
  await expect(page.locator('main img').first()).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.goto('/transactions');
  await expect(page.getByRole('row', { name: /Dinner out/ })).toContainText('£42.00');
  await expect(page.getByRole('row', { name: /Dinner out/ })).toContainText(today());
});
