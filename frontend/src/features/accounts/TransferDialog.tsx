import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { AccountsReady } from '@/components/shared/AccountsReady';
import { AccountSelect } from '@/components/shared/EntitySelects';
import { Field, MoneyInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { amountField, dateField, showFormError } from '@/lib/forms';
import type { Transfer } from '@/lib/types';

const schema = z
  .object({
    fromAccountId: z.string().min(1, 'Choose an account'),
    toAccountId: z.string().min(1, 'Choose an account'),
    amount: amountField,
    date: dateField,
    note: z.string().max(300, 'Use at most 300 characters'),
  })
  .refine((v) => v.fromAccountId !== v.toAccountId, { message: 'Choose two different accounts', path: ['toAccountId'] });

function TransferForm({ transfer, onDone }: { transfer?: Transfer; onDone: () => void }) {
  const { currency, today, money } = useFormat();
  const { data: accounts = [] } = useAccounts();
  const open = accounts.filter((a) => !a.isArchived);
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fromAccountId: transfer?.fromAccount.id ?? open[0]?.id ?? '',
      toAccountId: transfer?.toAccount.id ?? open[1]?.id ?? '',
      amount: transfer?.amount ?? '',
      date: transfer?.date ?? today,
      note: transfer?.note ?? '',
    },
  });
  const { errors } = form.formState;
  const fromId = useWatch({ control: form.control, name: 'fromAccountId' });
  const from = accounts.find((a) => a.id === fromId);
  const save = useSave((values: z.output<typeof schema>) => (transfer ? api.put(`/transfers/${transfer.id}`, values) : api.post('/transfers', values)), {
    success: transfer ? 'Transfer updated' : 'Money moved',
    onSuccess: onDone,
    onError: (e) => showFormError(form, e),
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="fromAccountId"
          render={({ field }) => (
            <Field label="From" error={errors.fromAccountId?.message} hint={from && `Balance ${money(from.balance)}`}>
              <AccountSelect value={field.value} onChange={field.onChange} />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="toAccountId"
          render={({ field }) => (
            <Field label="To" error={errors.toAccountId?.message}>
              <AccountSelect value={field.value} onChange={field.onChange} />
            </Field>
          )}
        />
        <Field label="Amount" error={errors.amount?.message}>
          <MoneyInput currency={currency} {...form.register('amount')} />
        </Field>
        <Field label="Date" error={errors.date?.message}>
          <Input type="date" max={today} {...form.register('date')} />
        </Field>
      </div>
      <Field label="Note (optional)" error={errors.note?.message}>
        <Input autoComplete="off" {...form.register('note')} />
      </Field>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {transfer ? 'Save changes' : 'Move money'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function TransferDialog({ open, transfer, onClose }: { open: boolean; transfer?: Transfer; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{transfer ? 'Edit transfer' : 'Transfer between accounts'}</DialogTitle>
          <DialogDescription>Transfers change both balances. They never count as income or spending.</DialogDescription>
        </DialogHeader>
        <AccountsReady>
          <TransferForm transfer={transfer} onDone={onClose} />
        </AccountsReady>
      </DialogContent>
    </Dialog>
  );
}
