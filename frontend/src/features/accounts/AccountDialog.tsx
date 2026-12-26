import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { LabelSelect } from '@/components/shared/EntitySelects';
import { Field, MoneyInput } from '@/components/shared/Field';
import { ColorPicker } from '@/components/shared/StylePickers';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/useAuth';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { showFormError, signedAmountField } from '@/lib/forms';
import { ACCOUNT_TYPES } from '@/lib/labels';
import type { Account, AccountType } from '@/lib/types';

const schema = z.object({
  name: z.string().trim().min(1, 'Give the account a name').max(60, 'Use at most 60 characters'),
  type: z.string(),
  openingBalance: z.string().transform((v) => v.trim() || '0').pipe(signedAmountField),
  color: z.string(),
});

function AccountForm({ account, onDone }: { account?: Account; onDone: () => void }) {
  const { currency } = useFormat();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: account?.name ?? '', type: account?.type ?? 'BANK', openingBalance: account?.openingBalance ?? '', color: account?.color ?? '#1e3a8a' },
  });
  const { errors } = form.formState;
  const type = useWatch({ control: form.control, name: 'type' });
  const save = useSave((values: z.output<typeof schema>) => (account ? api.patch(`/accounts/${account.id}`, values) : api.post('/accounts', values)), {
    success: account ? 'Account updated' : 'Account added',
    onSuccess: onDone,
    onError: (e) => showFormError(form, e),
  });
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      <Field label="Name" error={errors.name?.message}>
        <Input autoComplete="off" placeholder="Everyday account" {...form.register('name')} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="type"
          render={({ field }) => (
            <Field label="Type">
              <LabelSelect labels={ACCOUNT_TYPES} value={field.value as AccountType} onChange={field.onChange} />
            </Field>
          )}
        />
        <Field
          label="Opening balance"
          error={errors.openingBalance?.message}
          hint={type === 'CREDIT_CARD' ? 'Use a minus for money you owe, such as -150' : 'What it held when you started tracking'}
        >
          <MoneyInput currency={currency} inputMode="text" {...form.register('openingBalance')} />
        </Field>
      </div>
      <Controller control={form.control} name="color" render={({ field }) => <Field label="Color"><ColorPicker value={field.value} onChange={field.onChange} /></Field>} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {account ? 'Save changes' : 'Add account'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function AccountDialog({ open, account, onClose }: { open: boolean; account?: Account; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{account ? `Edit ${account.name}` : 'Add an account'}</DialogTitle>
          <DialogDescription>
            {account ? 'A new opening balance changes the current balance by the same amount.' : 'Mizan does not connect to your bank. You keep the entries yourself.'}
          </DialogDescription>
        </DialogHeader>
        <AccountForm account={account} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
