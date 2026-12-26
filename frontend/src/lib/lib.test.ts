import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, setSessionEndHandler, setTransport, toQuery } from './api';
import { addDays, formatDate, monthEnd, presetRange, shiftMonth, timeAgo } from './dates';
import { amountField, passwordField } from './forms';
import { axisTicks, cleanAmount, formatMoney, formatPercent } from './money';

describe('dates', () => {
  it('moves over month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthEnd('2028-02')).toBe('2028-02-29');
  });
  it('writes each date format', () => {
    expect(formatDate('2026-03-05', 'DMY_SLASH')).toBe('05/03/2026');
    expect(formatDate('2026-03-05', 'MDY_SLASH')).toBe('03/05/2026');
    expect(formatDate('2026-03-05', 'YMD_DASH')).toBe('2026-03-05');
    expect(formatDate('2026-03-05')).toBe('5 Mar 2026');
  });
  it('turns presets into dates', () => {
    expect(presetRange('last-month', '2026-01-15')).toEqual({ from: '2025-12-01', to: '2025-12-31' });
    expect(presetRange('last-3-months', '2026-02-10')).toEqual({ from: '2025-12-01', to: '2026-02-10' });
  });
  it('describes how long ago something was', () => {
    const now = Date.parse('2026-05-01T12:00:00Z');
    expect(timeAgo('2026-05-01T11:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-05-01T11:00:00Z', now)).toBe('1 hour ago');
    expect(timeAgo('2026-04-28T12:00:00Z', now)).toBe('3 days ago');
  });
});

describe('money', () => {
  it('formats each currency its own way', () => {
    expect(formatMoney('1234567.5', 'USD')).toBe('$1,234,567.50');
    expect(formatMoney('1234567.5', 'INR')).toBe('₹12,34,567.50');
    expect(formatMoney('-0.1', 'GBP')).toBe('-£0.10');
  });
  it('accepts separators in typed amounts', () => expect(cleanAmount(' 1,250.50 ')).toBe('1250.50'));
  it('shows percentages without needless decimals', () => {
    expect(formatPercent(50)).toBe('50%');
    expect(formatPercent(12.34)).toBe('12.3%');
    expect(formatPercent(null)).toBe('–');
  });
  it('makes round axis steps that cover every value', () => {
    expect(axisTicks([3400, 1200])).toEqual([0, 1000, 2000, 3000, 4000]);
    expect(axisTicks([-300, 500])).toEqual([-400, -200, 0, 200, 400, 600]);
    expect(axisTicks([0, 0])).toEqual([0]);
    expect(axisTicks([])).toEqual([0]);
  });
});

describe('form rules', () => {
  const message = (value: string) => amountField.safeParse(value).error?.issues[0]?.message;
  it('refuses amounts that are empty, zero, negative or too precise', () => {
    expect(message('')).toBe('Enter an amount');
    expect(message('0')).toBe('The amount must be greater than zero');
    expect(message('-5')).toBe('The amount must be greater than zero');
    expect(message('1.234')).toBe('Enter an amount such as 1250.50');
    expect(message('abc')).toBe('Enter an amount such as 1250.50');
    expect(amountField.parse('1,250.5')).toBe('1250.5');
  });
  it('asks for a password with letters and numbers', () => {
    expect(passwordField.safeParse('onlyletters').success).toBe(false);
    expect(passwordField.safeParse('river-stone-42').success).toBe(true);
  });
});

describe('api client', () => {
  const calls: string[] = [];
  const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
  const ended = vi.fn();
  beforeEach(() => setSessionEndHandler(ended));
  afterEach(() => {
    calls.length = 0;
    ended.mockClear();
  });

  it('leaves empty values out of the address', () => expect(toQuery({ a: 1, b: '', c: undefined, d: 'x y' })).toBe('?a=1&d=x+y'));

  it('refreshes once for several expired requests, then repeats them', async () => {
    let fresh = false;
    setTransport(async (path) => {
      calls.push(path);
      if (path === '/auth/refresh') {
        fresh = true;
        return answer(200);
      }
      return fresh ? answer(200, { path }) : answer(401);
    });
    await expect(Promise.all([api.get('/a'), api.get('/b')])).resolves.toEqual([{ path: '/a' }, { path: '/b' }]);
    expect(calls.filter((c) => c === '/auth/refresh')).toHaveLength(1);
    expect(ended).not.toHaveBeenCalled();
  });

  it('ends the session when the refresh is refused', async () => {
    setTransport(async () => answer(401, { error: { code: 'UNAUTHENTICATED', message: 'Please sign in.' } }));
    await expect(api.get('/a')).rejects.toMatchObject({ status: 401, message: 'Please sign in.' });
    expect(ended).toHaveBeenCalledOnce();
  });

  it('explains a lost connection', async () => {
    setTransport(async () => Promise.reject(new TypeError('failed')));
    await expect(api.get('/a')).rejects.toBeInstanceOf(ApiError);
    await expect(api.get('/a')).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
