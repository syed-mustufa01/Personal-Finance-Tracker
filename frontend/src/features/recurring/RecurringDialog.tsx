import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { AccountsReady } from '@/components/shared/AccountsReady';
import { LabelSelect } from '@/components/shared/EntitySelects';
import { Field } from '@/components/shared/Field';
import { TypeSwitch } from '@/components/shared/TypeSwitch';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input, Textarea } from '@/components/ui/input';
import { EntryFields, entryShape } from '@/features/transactions/EntryFields';
import { useFormat } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { dateField, showFormError } from '@/lib/forms';
import { FREQUENCIES, METHOD_FOR_ACCOUNT } from '@/lib/labels';
import type { Frequency, Recurring } from '@/lib/types';

const schema = z
  .object({ ...entryShape, frequency: z.string(), startDate: dateField, endDate: z.string() })
  .refine((v) => !v.endDate || v.endDate >= v.startDate, { message: 'The end date must not be before the start', path: ['endDate'] });

function RecurringForm({ schedule, onDone }: { schedule?: Recurring; onDone: () => void }) {
  const { today, date } = useFormat();
  const { data: accounts } = useAccounts();
  const firstAccount = accounts?.find((a) => !a.isArchived);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      type: schedule?.type ?? ('EXPENSE' as const),
      title: schedule?.title ?? '',
      amount: schedule?.amount ?? '',
      accountId: schedule?.account.id ?? firstAccount?.id ?? '',
      categoryId: schedule?.category.id ?? '',
      paymentMethod: schedule?.paymentMethod ?? (firstAccount ? METHOD_FOR_ACCOUNT[firstAccount.type] : 'CASH'),
      notes: schedule?.notes ?? '',
      frequency: schedule?.frequency ?? 'MONTHLY',
      startDate: schedule?.startDate ?? today,
      endDate: schedule?.endDate ?? '',
    },
  });
  const { errors } = form.formState;
  const startDate = useWatch({ control: form.control, name: 'startDate' });
  const save = useSave(
    ({ endDate, ...values }: z.output<typeof schema>) => {
      const body = { ...values, endDate: endDate || null };
      return schedule ? api.put(`/recurring/${schedule.id}`, body) : api.post('/recurring', body);
    },
    { success: schedule ? 'Schedule updated' : 'Schedule created', onSuccess: onDone, onError: (error) => showFormError(form, error) },
  );

  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      {!schedule && (
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <TypeSwitch
              value={field.value}
              onChange={(type) => {
                field.onChange(type);
                form.setValue('categoryId', '');
              }}
            />
          )}
        />
      )}
      <EntryFields form={form as never}>
        <Controller
          control={form.control}
          name="frequency"
          render={({ field }) => (
            <Field label="How often">
              <LabelSelect labels={FREQUENCIES} value={field.value as Frequency} onChange={field.onChange} />
            </Field>
          )}
        />
      </EntryFields>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {schedule ? (
          <div className="text-sm">
            <p className="font-medium">Next date</p>
            <p className="text-muted-foreground mt-2">{schedule.nextDate ? date(schedule.nextDate) : 'The schedule has ended'}</p>
          </div>
        ) : (
          <Field
            label="First date"
            error={errors.startDate?.message}
            hint={startDate < today ? 'Payments due since then are added now' : startDate === today ? 'The first payment is added today' : undefined}
          >
            <Input type="date" {...form.register('startDate')} />
          </Field>
        )}
        <Field label="Ends (optional)" error={errors.endDate?.message}>
          <Input type="date" min={startDate} {...form.register('endDate')} />
        </Field>
      </div>
      <Field label="Notes (optional)" error={errors.notes?.message}>
        <Textarea rows={2} {...form.register('notes')} />
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {schedule ? 'Save changes' : 'Create schedule'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function RecurringDialog({ open, schedule, onClose }: { open: boolean; schedule?: Recurring; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{schedule ? 'Edit schedule' : 'New recurring transaction'}</DialogTitle>
          <DialogDescription>
            {schedule ? 'Changes apply from the next date on. Past entries stay as they are.' : 'It is added to your transactions by itself on every due date.'}
          </DialogDescription>
        </DialogHeader>
        <AccountsReady>
          <RecurringForm schedule={schedule} onDone={onClose} />
        </AccountsReady>
      </DialogContent>
    </Dialog>
  );
}
