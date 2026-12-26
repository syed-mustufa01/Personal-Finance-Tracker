import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { toSlices } from '@/components/charts/CategoryDonut';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field, PasswordInput } from '@/components/shared/Field';
import { Meter } from '@/components/shared/Meter';
import { safeNext } from '@/lib/navigation';
import type { CategoryTotal } from '@/lib/types';
import { allocation } from './budgets/BudgetDialog';
import { monthlyEquivalent } from './recurring/RecurringPage';
import { describeDevice } from './settings/Sessions';

describe('rules inside the pages', () => {
  it('returns only to addresses inside the app after sign-in', () => {
    expect(safeNext('/reports?month=2026-01')).toBe('/reports?month=2026-01');
    for (const bad of [null, '', '//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)']) expect(safeNext(bad)).toBe('/dashboard');
  });

  it('adds up category limits in whole cents', () => {
    expect(allocation('0.30', [{ categoryId: 'a', limit: '0.10' }, { categoryId: 'b', limit: '0.20' }])).toEqual({ allocated: 0.3, left: 0 });
    expect(allocation('100', [{ categoryId: 'a', limit: '150' }]).left).toBe(-50);
  });

  it('converts schedules to a monthly amount and skips the paused ones', () => {
    const row = { type: 'EXPENSE', amount: '120.00', frequency: 'YEARLY', isActive: true, nextDate: '2027-01-01' } as const;
    expect(monthlyEquivalent([row, { ...row, isActive: false }, { ...row, type: 'INCOME' }], 'EXPENSE')).toBeCloseTo(10);
  });

  it('folds small categories together without losing any amount', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ id: `${i}`, name: `C${i}`, color: '#000000', amount: '10.00', share: 10 }) as CategoryTotal);
    const slices = toSlices(many);
    expect(slices).toHaveLength(7);
    expect(slices.at(-1)).toMatchObject({ name: '4 more', amount: 40, share: 40 });
    expect(toSlices(many.slice(0, 7))).toHaveLength(7);
  });

  it('names a device', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1')).toEqual({ name: 'Safari on iOS', isMobile: true });
    expect(describeDevice(null).name).toBe('Unknown browser on an unknown system');
  });
});

describe('shared components', () => {
  it('links a field to its error and shows a password on request', async () => {
    render(
      <Field label="Password" error="Too short">
        <PasswordInput />
      </Field>,
    );
    const input = screen.getByLabelText('Password');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription('Too short');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
  });

  it('says the real percentage of a full meter', () => {
    render(<Meter percent={130} label="Food" status="EXCEEDED" />);
    expect(screen.getByRole('progressbar', { name: 'Food' })).toHaveAttribute('aria-valuetext', '130%');
  });

  it('acts only after a confirmation', async () => {
    const confirm = vi.fn();
    render(<ConfirmDialog open onOpenChange={() => {}} title="Delete it?" description="Gone for good." confirmLabel="Delete" onConfirm={confirm} />);
    expect(confirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(confirm).toHaveBeenCalledOnce();
  });
});
