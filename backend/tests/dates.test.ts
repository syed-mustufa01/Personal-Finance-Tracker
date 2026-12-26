import { describe, expect, it } from 'vitest';
import { addMonths, listMonths, monthEnd, occurrence, previousPeriod, todayIn } from '../src/lib/dates.js';

describe('dates', () => {
  it('keeps the end of the month in shorter months, and returns to it', () => {
    expect([0, 1, 2, 3].map((n) => occurrence('2026-01-31', 'MONTHLY', n))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(occurrence('2024-02-29', 'YEARLY', 1)).toBe('2025-02-28');
    expect(occurrence('2024-02-29', 'YEARLY', 4)).toBe('2028-02-29');
    expect(occurrence('2026-11-30', 'QUARTERLY', 1)).toBe('2027-02-28');
    expect(occurrence('2026-12-25', 'BIWEEKLY', 1)).toBe('2027-01-08');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-15');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
  });

  it('finds the period to compare with', () => {
    expect(previousPeriod('2026-03-01', '2026-03-31')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(previousPeriod('2026-02-01', '2026-02-28')).toEqual({ from: '2026-01-01', to: '2026-01-31' });
    expect(previousPeriod('2026-03-01', '2026-03-15')).toEqual({ from: '2026-02-01', to: '2026-02-15' });
    expect(previousPeriod('2026-03-01', '2026-03-30')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(previousPeriod('2026-01-01', '2026-12-31')).toEqual({ from: '2025-01-01', to: '2025-12-31' });
    expect(previousPeriod('2026-03-10', '2026-03-16')).toEqual({ from: '2026-03-03', to: '2026-03-09' });
  });

  it('knows the date where the user is', () => {
    const moment = new Date('2026-06-30T20:30:00Z');
    expect(todayIn('Asia/Karachi', moment)).toBe('2026-07-01');
    expect(todayIn('America/New_York', moment)).toBe('2026-06-30');
    expect(listMonths('2025-11-20', '2026-02-01')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});
