import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { ArrowDownToLine, ArrowUpFromLine, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { AccountsReady } from '@/components/shared/AccountsReady';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { AccountSelect } from '@/components/shared/EntitySelects';
import { Field, MoneyInput } from '@/components/shared/Field';
import { Meter } from '@/components/shared/Meter';
import { ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFormat } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { amountField, dateField, showFormError } from '@/lib/forms';
import { formatPercent } from '@/lib/money';
import type { Contribution, GoalDetail } from '@/lib/types';

const schema = z.object({ amount: amountField, date: dateField, accountId: z.string(), note: z.string().max(300, 'Use at most 300 characters') });

function MoneyForm({ goal }: { goal: GoalDetail }) {
  const { currency, today } = useFormat();
  const { data: accounts } = useAccounts();
  const completed = goal.status === 'COMPLETED';
  const [type, setType] = useState<Contribution['type']>(completed ? 'WITHDRAWAL' : 'DEPOSIT');
  const adding = type === 'DEPOSIT';
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { amount: '', date: today, accountId: accounts?.find((a) => !a.isArchived)?.id ?? '', note: '' },
  });
  const { errors } = form.formState;
  const save = useSave(
    ({ accountId, ...v }: z.output<typeof schema>) => api.post(`/goals/${goal.id}/contributions`, { ...v, type, accountId: accountId || null }),
    {
      success: adding ? 'Contribution added' : 'Withdrawal recorded',
      onSuccess: () => form.reset({ ...form.getValues(), amount: '', note: '' }),
      onError: (e) => showFormError(form, e),
    },
  );
  if (completed && Number(goal.saved) === 0) return null;
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-4 border-b p-5">
      {!completed && (
        <Tabs value={type} onValueChange={(v) => setType(v as Contribution['type'])}>
          <TabsList className="w-full" aria-label="Direction">
            <TabsTrigger value="DEPOSIT">Add money</TabsTrigger>
            <TabsTrigger value="WITHDRAWAL">Take out</TabsTrigger>
          </TabsList>
        </Tabs>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Amount" error={errors.amount?.message}>
          <MoneyInput currency={currency} {...form.register('amount')} />
        </Field>
        <Field label="Date" error={errors.date?.message}>
          <Input type="date" max={today} {...form.register('date')} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="accountId"
        render={({ field }) => (
          <Field label={adding ? 'From account' : 'To account'} error={errors.accountId?.message} hint="Moves the balance. It is not counted as income or spending.">
            <AccountSelect value={field.value} onChange={field.onChange} anyLabel="Not one of my accounts" />
          </Field>
        )}
      />
      <Field label="Note (optional)" error={errors.note?.message}>
        <Input autoComplete="off" {...form.register('note')} />
      </Field>
      <Button type="submit" loading={save.isPending}>
        {adding ? 'Add to goal' : 'Take out'}
      </Button>
    </form>
  );
}

function History({ goal }: { goal: GoalDetail }) {
  const { money, date } = useFormat();
  const [removing, setRemoving] = useState<Contribution | null>(null);
  const remove = useSave((id: string) => api.delete(`/goals/${goal.id}/contributions/${id}`), { success: 'Entry deleted', onSuccess: () => setRemoving(null) });
  return (
    <div className="flex-1 py-2">
      <h3 className="px-5 pt-3 pb-1 font-bold">History</h3>
      {goal.contributions.length === 0 && <p className="text-muted-foreground px-5 py-3 text-sm">Your first contribution will show here.</p>}
      <ul className="divide-y">
        {goal.contributions.map((c) => {
          const added = c.type === 'DEPOSIT';
          const Icon = added ? ArrowDownToLine : ArrowUpFromLine;
          return (
            <li key={c.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
              <Icon className="text-muted-foreground size-4 shrink-0" aria-label={added ? 'Added' : 'Taken out'} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{c.note || (added ? 'Contribution' : 'Withdrawal')}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {date(c.date)}
                  {c.account && `, ${c.account.name}`}
                </p>
              </div>
              <span className="figures text-sm font-semibold">
                {added ? '+' : '−'}
                {money(c.amount)}
              </span>
              <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Delete entry of ${date(c.date)}`} onClick={() => setRemoving(c)}>
                <Trash2 />
              </Button>
            </li>
          );
        })}
      </ul>
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Delete this entry?"
        description={removing?.account ? `The balance of ${removing.account.name} will be corrected too.` : 'The goal will be recalculated without it.'}
        confirmLabel="Delete entry"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  );
}

export function GoalSheet({ goalId, onClose }: { goalId: string | null; onClose: () => void }) {
  const { money } = useFormat();
  const { data: goal, error, refetch } = useQuery({
    queryKey: ['goals', goalId],
    queryFn: () => api.get<GoalDetail>(`/goals/${goalId}`),
    enabled: Boolean(goalId),
  });
  return (
    <Sheet open={Boolean(goalId)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="overflow-y-auto">
        <Button variant="ghost" size="icon-sm" className="absolute top-3.5 right-3.5" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
        {goal ? (
          <>
            <div className="border-b p-5 pr-14">
              <div className="flex items-center gap-3">
                <CategoryIcon icon={goal.icon} color={goal.color} className="size-11 [&_svg]:size-5" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-lg font-bold">{goal.name}</SheetTitle>
                  <SheetDescription className="figures text-muted-foreground text-sm">
                    {money(goal.saved)} of {money(goal.targetAmount)} ({formatPercent(goal.percent, 0)})
                  </SheetDescription>
                </div>
              </div>
              <Meter percent={goal.percent} label={`${goal.name} progress`} className="mt-4" />
            </div>
            <AccountsReady>
              <MoneyForm key={goal.id + goal.status} goal={goal} />
            </AccountsReady>
            <History goal={goal} />
          </>
        ) : (
          <div className="grid gap-4 p-5 pr-14">
            <SheetTitle className="sr-only">Savings goal</SheetTitle>
            <SheetDescription className="sr-only">Loading the goal</SheetDescription>
            {error ? <ErrorState error={error} onRetry={() => void refetch()} /> : [48, 160, 240].map((height) => <Skeleton key={height} style={{ height }} />)}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
