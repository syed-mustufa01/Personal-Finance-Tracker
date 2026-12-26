import type { ReactNode } from 'react';
import { Controller, type FieldValues, type Path, type PathValue, type UseFormReturn, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { AccountSelect, CategorySelect, LabelSelect } from '@/components/shared/EntitySelects';
import { Field, MoneyInput } from '@/components/shared/Field';
import { Input } from '@/components/ui/input';
import { useAccounts } from '@/hooks/useData';
import { useFormat } from '@/hooks/useAuth';
import { amountField } from '@/lib/forms';
import { METHOD_FOR_ACCOUNT, PAYMENT_METHODS } from '@/lib/labels';
import type { PaymentMethod, TransactionType } from '@/lib/types';

/** The fields that a single transaction and a recurring one have in common. */
export const entryShape = {
  type: z.enum(['INCOME', 'EXPENSE']),
  title: z.string().trim().min(1, 'Give it a title').max(120, 'Use at most 120 characters'),
  amount: amountField,
  accountId: z.string().min(1, 'Choose an account'),
  categoryId: z.string().min(1, 'Choose a category'),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER', 'CREDIT_CARD', 'DEBIT_CARD', 'DIGITAL_WALLET']),
  notes: z.string().max(1000, 'Use at most 1000 characters'),
};

export interface EntryValues extends FieldValues {
  type: TransactionType;
  title: string;
  amount: string;
  accountId: string;
  categoryId: string;
  paymentMethod: PaymentMethod;
  notes: string;
}

export function EntryFields<T extends EntryValues>({ form: anyForm, children }: { form: UseFormReturn<T, unknown, never>; children?: ReactNode }) {
  const form = anyForm as unknown as UseFormReturn<EntryValues>;
  const { currency } = useFormat();
  const { data: accounts } = useAccounts();
  const { errors } = form.formState;
  const [type, accountId] = useWatch({ control: form.control, name: ['type', 'accountId'] });

  const chooseAccount = (id: string) => {
    form.setValue('accountId', id, { shouldValidate: form.formState.isSubmitted });
    const account = accounts?.find((a) => a.id === id);
    // A sensible guess, but never over a choice the user already made.
    if (account && !form.formState.dirtyFields.paymentMethod) {
      form.setValue('paymentMethod' as Path<EntryValues>, METHOD_FOR_ACCOUNT[account.type] as PathValue<EntryValues, Path<EntryValues>>);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label="Title" error={errors.title?.message} className="sm:col-span-2">
        <Input autoComplete="off" placeholder={type === 'INCOME' ? 'Monthly salary' : 'Weekly groceries'} {...form.register('title')} />
      </Field>
      <Field label="Amount" error={errors.amount?.message}>
        <MoneyInput currency={currency} {...form.register('amount')} />
      </Field>
      {children}
      <Controller
        control={form.control}
        name="categoryId"
        render={({ field }) => (
          <Field label="Category" error={errors.categoryId?.message}>
            <CategorySelect type={type} value={field.value} onChange={field.onChange} />
          </Field>
        )}
      />
      <Field label="Account" error={errors.accountId?.message}>
        <AccountSelect value={accountId} onChange={chooseAccount} />
      </Field>
      <Controller
        control={form.control}
        name="paymentMethod"
        render={({ field }) => (
          <Field label="Payment method" className="sm:col-span-2">
            <LabelSelect labels={PAYMENT_METHODS} value={field.value} onChange={field.onChange} />
          </Field>
        )}
      />
    </div>
  );
}
