import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Field, MoneyInput } from '@/components/shared/Field';
import { ColorPicker, IconPicker } from '@/components/shared/StylePickers';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/useAuth';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { amountField, showFormError } from '@/lib/forms';
import type { Goal } from '@/lib/types';

const IDEAS = [
  { name: 'Emergency Fund', icon: 'shield-check', color: '#047857' },
  { name: 'New Car', icon: 'car', color: '#2563eb' },
  { name: 'Vacation', icon: 'plane', color: '#0284c7' },
  { name: 'New Laptop', icon: 'laptop', color: '#7c3aed' },
  { name: 'Home Purchase', icon: 'house', color: '#1e3a8a' },
];

const schema = z.object({
  name: z.string().trim().min(1, 'Give the goal a name').max(60, 'Use at most 60 characters'),
  targetAmount: amountField,
  targetDate: z.string(),
  icon: z.string(),
  color: z.string(),
});

function GoalForm({ goal, onDone }: { goal?: Goal; onDone: () => void }) {
  const { currency, today } = useFormat();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: goal?.name ?? '',
      targetAmount: goal?.targetAmount ?? '',
      targetDate: goal?.targetDate ?? '',
      icon: goal?.icon ?? 'piggy-bank',
      color: goal?.color ?? '#047857',
    },
  });
  const { errors } = form.formState;
  const save = useSave(
    ({ targetDate, ...values }: z.output<typeof schema>) => {
      const body = { ...values, targetDate: targetDate || null };
      return goal ? api.put(`/goals/${goal.id}`, body) : api.post('/goals', body);
    },
    { success: goal ? 'Goal updated' : 'Goal created', onSuccess: onDone, onError: (e) => showFormError(form, e) },
  );
  return (
    <form noValidate onSubmit={form.handleSubmit((v) => save.mutate(v))} className="grid gap-5">
      {!goal && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Ideas">
          {IDEAS.map((idea) => (
            <Button
              key={idea.name}
              variant="outline"
              size="sm"
              onClick={() => {
                form.setValue('name', idea.name, { shouldValidate: form.formState.isSubmitted });
                form.setValue('icon', idea.icon);
                form.setValue('color', idea.color);
              }}
            >
              {idea.name}
            </Button>
          ))}
        </div>
      )}
      <Field label="Name" error={errors.name?.message}>
        <Input autoComplete="off" {...form.register('name')} />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Target amount" error={errors.targetAmount?.message}>
          <MoneyInput currency={currency} {...form.register('targetAmount')} />
        </Field>
        <Field label="Target date (optional)" error={errors.targetDate?.message}>
          <Input type="date" min={goal ? undefined : today} {...form.register('targetDate')} />
        </Field>
      </div>
      <Controller control={form.control} name="icon" render={({ field }) => <Field label="Icon"><IconPicker value={field.value} onChange={field.onChange} /></Field>} />
      <Controller control={form.control} name="color" render={({ field }) => <Field label="Color"><ColorPicker value={field.value} onChange={field.onChange} /></Field>} />
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {goal ? 'Save changes' : 'Create goal'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function GoalDialog({ open, goal, onClose }: { open: boolean; goal?: Goal; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{goal ? `Edit ${goal.name}` : 'New savings goal'}</DialogTitle>
          <DialogDescription>With a date, you also see how much to save each month.</DialogDescription>
        </DialogHeader>
        <GoalForm goal={goal} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
