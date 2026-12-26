import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { app, client, fieldErrors, newUser, PASSWORD, uniqueEmail } from './helpers.js';

const cookies = (res: request.Response) => (res.headers['set-cookie'] as unknown as string[]) ?? [];
const refreshCookie = (res: request.Response) => cookies(res).find((c) => c.startsWith('mizan_refresh='))!.split(';')[0]!;
const refreshWith = (cookie: string) => request(app).post('/api/v1/auth/refresh').set('X-Requested-With', 'mizan').set('Cookie', cookie);

describe('registration', () => {
  it('creates a user with default categories, a cash account and a hashed password', async () => {
    const user = await newUser({ currency: 'PKR' });
    const me = await user.get('/users/me');
    expect(me.body).toMatchObject({ email: user.email, settings: { currency: 'PKR' } });
    expect(JSON.stringify(me.body)).not.toMatch(/password|hash/i);
    expect((await user.get('/categories?type=INCOME')).body).toHaveLength(6);
    expect((await user.get('/categories?type=EXPENSE')).body).toHaveLength(11);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.passwordHash).toMatch(/^\$2b\$/);
  });

  it('refuses an email that is taken, whatever its capitals', async () => {
    const user = await newUser();
    const res = await client().post('/auth/register', { name: 'Other', email: user.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(409);
  });

  it.each([
    ['a short password', { password: 'short1' }, 'password'],
    ['a password without a number', { password: 'only-letters-here' }, 'password'],
    ['a password longer than bcrypt reads', { password: `${'é'.repeat(40)}a1` }, 'password'],
    ['an invalid email', { email: 'nobody' }, 'email'],
    ['a blank name', { name: '   ' }, 'name'],
    ['an unknown currency', { currency: 'XYZ' }, 'currency'],
    ['an unknown time zone', { timezone: 'Mars/Base' }, 'timezone'],
  ])('refuses %s', async (_label, change, field) => {
    const res = await client().post('/auth/register', { name: 'A', email: uniqueEmail(), password: PASSWORD, ...change });
    expect(res.status).toBe(422);
    expect(fieldErrors(res.body)).toContain(field);
  });
});

describe('sign-in', () => {
  it('sets HttpOnly cookies and keeps tokens out of the body', async () => {
    const user = await newUser();
    const res = await client().post('/auth/login', { email: user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(cookies(res)).toHaveLength(2);
    for (const cookie of cookies(res)) expect(cookie).toMatch(/HttpOnly/);
    expect(JSON.stringify(res.body)).not.toMatch(/token/i);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const user = await newUser();
    const wrong = await client().post('/auth/login', { email: user.email, password: 'wrong-pass-1' });
    const unknown = await client().post('/auth/login', { email: uniqueEmail(), password: 'wrong-pass-1' });
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(wrong.body).toEqual(unknown.body);
  });

  it('limits repeated failures', async () => {
    const limited = createApp();
    const attempt = () =>
      request(limited).post('/api/v1/auth/login').set('X-Requested-With', 'mizan').send({ email: 'x@test.example', password: 'nope-nope-1' });
    const statuses = [];
    for (let i = 0; i < 9; i++) statuses.push((await attempt()).status);
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(401));
    expect(statuses[8]).toBe(429);
  });
});

describe('sessions', () => {
  it('refuses requests without a session, or with a forged token', async () => {
    expect((await client().get('/transactions')).status).toBe(401);
    const none = `${btoa('{"alg":"none","typ":"JWT"}')}.${btoa('{"sub":"x","sid":"y"}')}.`;
    const res = await request(app).get('/api/v1/users/me').set('Cookie', `mizan_access=${none}`);
    expect(res.status).toBe(401);
  });

  it('ends the session on sign-out, even for a copied access token', async () => {
    const user = await newUser();
    const login = await client().post('/auth/login', { email: user.email, password: PASSWORD });
    const both = cookies(login).map((c) => c.split(';')[0]).join('; ');
    const me = () => request(app).get('/api/v1/users/me').set('Cookie', both);
    expect((await me()).status).toBe(200);
    await request(app).post('/api/v1/auth/logout').set('X-Requested-With', 'mizan').set('Cookie', both).expect(204);
    expect((await me()).status).toBe(401);
    expect((await refreshWith(both)).status).toBe(401);
  });

  it('replaces the refresh token and ends the session when an old one is used later', async () => {
    const user = await newUser();
    const first = refreshCookie(await client().post('/auth/login', { email: user.email, password: PASSWORD }));
    const rotated = await refreshWith(first).expect(200);
    const second = refreshCookie(rotated);
    expect(second).not.toBe(first);

    // Right away it counts as two tabs racing: an access token, but no new refresh token.
    const race = await refreshWith(first).expect(200);
    expect(cookies(race).some((c) => c.startsWith('mizan_refresh='))).toBe(false);

    await prisma.session.updateMany({ where: { userId: user.id }, data: { rotatedAt: new Date(Date.now() - 60_000) } });
    expect((await refreshWith(first)).status).toBe(401);
    expect((await refreshWith(second)).status).toBe(401);
  });

  it('lists devices and signs out the others', async () => {
    const user = await newUser();
    const other = client();
    await other.post('/auth/login', { email: user.email, password: PASSWORD });
    const sessions = await user.get('/auth/sessions');
    expect(sessions.body).toHaveLength(2);
    expect(sessions.body.filter((s: { isCurrent: boolean }) => s.isCurrent)).toHaveLength(1);
    expect((await user.delete('/auth/sessions')).status).toBe(204);
    expect((await other.get('/users/me')).status).toBe(401);
    expect((await user.get('/users/me')).status).toBe(200);
  });
});

describe('password reset', () => {
  const tokenFrom = (link: string) => link.split('#token=')[1]!;

  it('changes the password once and signs out every device', async () => {
    const user = await newUser();
    const asked = await client().post('/auth/forgot-password', { email: user.email });
    const token = tokenFrom(asked.body.resetLink);
    const reset = () => client().post('/auth/reset-password', { token, password: 'brand-new-pass-9' });
    expect((await reset()).status).toBe(204);
    expect((await user.get('/users/me')).status).toBe(401);
    expect((await client().post('/auth/login', { email: user.email, password: PASSWORD })).status).toBe(401);
    expect((await client().post('/auth/login', { email: user.email, password: 'brand-new-pass-9' })).status).toBe(200);
    expect((await reset()).body.error.code).toBe('INVALID_TOKEN');
  });

  it('refuses an expired link, and an older link once a new one was sent', async () => {
    const user = await newUser();
    const ask = async () => tokenFrom((await client().post('/auth/forgot-password', { email: user.email })).body.resetLink);
    const older = await ask();
    const newer = await ask();
    const reset = (token: string) => client().post('/auth/reset-password', { token, password: 'brand-new-pass-9' });
    expect((await reset(older)).status).toBe(400);
    await prisma.passwordResetToken.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(0) } });
    expect((await reset(newer)).status).toBe(400);
  });

  it('does not reveal whether an email is registered', async () => {
    const res = await client().post('/auth/forgot-password', { email: uniqueEmail() });
    expect(res.status).toBe(200);
    expect(res.body.resetLink).toBeUndefined();
  });
});

describe('cross-site requests', () => {
  it('needs the custom header', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ email: 'a@b.example', password: 'x' });
    expect(res.status).toBe(403);
  });

  it('refuses other origins and accepts the app', async () => {
    const from = (origin: string) =>
      request(app).post('/api/v1/auth/logout').set('X-Requested-With', 'mizan').set('Origin', origin);
    expect((await from('https://evil.example')).status).toBe(403);
    expect((await from('null')).status).toBe(403);
    expect((await from('http://localhost:5173')).status).toBe(204);
  });
});
