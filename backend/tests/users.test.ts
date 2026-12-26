import { describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { client, created, expenseOf, newUser, PASSWORD, today, uniqueEmail } from './helpers.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

describe('profile', () => {
  it('changes the name freely, and the email only with the password', async () => {
    const user = await newUser();
    expect((await user.patch('/users/me', { name: 'New Name' })).body.name).toBe('New Name');
    const email = uniqueEmail();
    expect((await user.patch('/users/me', { email })).status).toBe(422);
    expect((await user.patch('/users/me', { email, currentPassword: 'wrong-pass-1' })).status).toBe(422);
    expect((await user.patch('/users/me', { email, currentPassword: PASSWORD })).body.email).toBe(email);
  });

  it('changes the password and signs out other devices', async () => {
    const user = await newUser();
    const other = client();
    await other.post('/auth/login', { email: user.email, password: PASSWORD });
    expect((await user.post('/users/me/password', { currentPassword: 'nope', newPassword: 'another-pass-3' })).status).toBe(422);
    expect((await user.post('/users/me/password', { currentPassword: PASSWORD, newPassword: 'another-pass-3' })).status).toBe(204);
    expect((await user.get('/users/me')).status).toBe(200);
    expect((await other.get('/users/me')).status).toBe(401);
  });

  it('stores a real picture and refuses a file that only claims to be one', async () => {
    const user = await newUser();
    const upload = (data: Buffer) =>
      user.agent.put('/api/v1/users/me/avatar').set('X-Requested-With', 'mizan').attach('avatar', data, { filename: 'me.png', contentType: 'image/png' });
    expect((await upload(Buffer.from('<svg onload="alert(1)"/>'))).status).toBe(400);
    expect((await upload(Buffer.alloc(2 * 1024 * 1024 + 1))).status).toBe(413);
    const res = await upload(PNG);
    expect(res.status).toBe(200);
    const picture = await user.agent.get(res.body.avatarUrl);
    expect(picture.headers['content-type']).toBe('image/png');
    expect(picture.body.equals(PNG)).toBe(true);
    expect((await user.delete('/users/me/avatar')).body.avatarUrl).toBeNull();
  });

  it('saves preferences and checks their values', async () => {
    const user = await newUser();
    const res = await user.patch('/settings', { currency: 'AED', dateFormat: 'YMD_DASH', theme: 'DARK', reminderDays: 7, notifyGoals: false });
    expect(res.body).toMatchObject({ currency: 'AED', dateFormat: 'YMD_DASH', theme: 'DARK', reminderDays: 7, notifyGoals: false, notifyBudgets: true });
    expect((await user.patch('/settings', { reminderDays: 90 })).status).toBe(422);
    expect((await user.patch('/settings', { currency: 'BTC' })).status).toBe(422);
  });

  it('exports everything the user entered, without secrets', async () => {
    const user = await newUser();
    await created(user.post('/transactions', expenseOf(user, '12.34', { notes: 'for the export' })));
    const res = await user.get('/users/me/export');
    expect(res.headers['content-disposition']).toContain('mizan-data.json');
    expect(res.body.transactions).toMatchObject([{ amount: '12.34', date: today, notes: 'for the export', category: 'Food and Dining' }]);
    expect(res.text).not.toMatch(/passwordHash|tokenHash/);
  });

  it('deletes the account with all of its records', async () => {
    const user = await newUser();
    await created(user.post('/transactions', expenseOf(user, '5')));
    await created(user.post('/recurring', { ...expenseOf(user, '9'), startDate: today, frequency: 'MONTHLY' }));
    const goal = await created(user.post('/goals', { name: 'Trip', targetAmount: '100' }));
    await created(user.post(`/goals/${goal.id}/contributions`, { amount: '10', date: today, accountId: user.cash }));
    await created(user.post('/budgets', { month: today.slice(0, 7), totalLimit: '50', items: [{ categoryId: user.category('Shopping'), limit: '20' }] }));

    expect((await user.delete('/users/me', { password: 'wrong-pass-1' })).status).toBe(422);
    expect((await user.delete('/users/me', { password: PASSWORD })).status).toBe(204);
    const where = { userId: user.id };
    const left = await Promise.all([
      prisma.transaction.count({ where }), prisma.account.count({ where }), prisma.category.count({ where }), prisma.budgetItem.count({ where }),
      prisma.savingsContribution.count({ where }), prisma.session.count({ where }), prisma.recurringTransaction.count({ where }),
    ]);
    expect(left).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect((await client().post('/auth/login', { email: user.email, password: PASSWORD })).status).toBe(401);
  });
});
