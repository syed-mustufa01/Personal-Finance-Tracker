import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { LabelSelect } from '@/components/shared/EntitySelects';
import { Field } from '@/components/shared/Field';
import { TypeSwitch } from '@/components/shared/TypeSwitch';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useFormat } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { dateField, showFormError } from '@/lib/forms';
import { FREQUENCIES, METHOD_FOR_ACCOUNT } from '@/lib/labels';
import type { Frequency, Transaction, TransactionType } from '@/lib/types';
import { EntryFields, entryShape } from './EntryFields';

const schema = z
  .object({ ...entryShape, date: dateField, repeats: z.boolean(), frequency: z.string(), endDate: z.string() })
  .refine((v) => !v.repeats || !v.endDate || v.endDate >= v.date, { message: 'The end date must not be before the start', path: ['endDate'] });
type Values = z.output<typeof schema>;

export function TransactionForm({ transaction, initialType = 'EXPENSE', onDone }: { transaction?: Transaction; initialType?: TransactionType; onDone: () => void }) {
  const { today } = useFormat();
  const { data: accounts } = useAccounts();
  const firstAccount = accounts?.find((a) => !a.isArchived);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: transaction?.type ?? initialType,
      title: transaction?.title ?? '',
      amount: transaction?.amount ?? '',
      accountId: transaction?.account.id ?? firstAccount?.id ?? '',
      categoryId: transaction?.category.id ?? '',
      paymentMethod: transaction?.paymentMethod ?? (firstAccount ? METHOD_FOR_ACCOUNT[firstAccount.type] : 'CASH'),
      notes: transaction?.notes ?? '',
      date: transaction?.date ?? today,
      repeats: false,
      frequency: 'MONTHLY',
      endDate: '',
    },
  });
  const { errors } = form.formState;
  const [repeats, date] = useWatch({ control: form.control, name: ['repeats', 'date'] });

  const save = useSave(
    ({ repeats: isRepeating, frequency, endDate, ...values }: Values) =>
      transaction
        ? api.put(`/transactions/${transaction.id}`, values)
        : api.post('/transactions', { ...values, recurring: isRepeating ? { frequency, endDate: endDate || null } : null }),
    { success: transaction ? 'Transaction updated' : 'Transaction added', onSuccess: onDone, onError: (error) => showFormError(form, error) },
  );

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <TypeSwitch
            value={field.value}
            onChange={(type) => {
              field.onChange(type);
              // Categories belong to one type.
              form.setValue('categoryId', '');
            }}
          />
        )}
      />
      <EntryFields form={form as never}>
        <Field label="Date" error={errors.date?.message}>
          <Input type="date" max={today} {...form.register('date')} />
        </Field>
      </EntryFields>
      <Field label="Notes (optional)" error={errors.notes?.message}>
        <Textarea rows={2} {...form.register('notes')} />
      </Field>
      {!transaction && (
        <div className="rounded-lg border p-4">
          <label className="flex items-center justify-between gap-4 text-sm font-medium">
            Repeat this transaction
            <Controller control={form.control} name="repeats" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
          </label>
          {repeats && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Controller
                control={form.control}
                name="frequency"
                render={({ field }) => (
                  <Field label="How often">
                    <LabelSelect labels={FREQUENCIES} value={field.value as Frequency} onChange={field.onChange} />
                  </Field>
                )}
              />
              <Field label="Ends (optional)" error={errors.endDate?.message}>
                <Input type="date" min={date} {...form.register('endDate')} />
              </Field>
            </div>
          )}
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {transaction ? 'Save changes' : 'Add transaction'}
        </Button>
      </DialogFooter>
    </form>
  );
}
