import { Plus, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { toast } from 'sonner';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { Field, MoneyInput } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useFormat } from '@/hooks/useAuth';
import { useCategories } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api, ApiError } from '@/lib/api';
import { monthLabel } from '@/lib/dates';
import { amountField, messageOf } from '@/lib/forms';
import { cleanAmount } from '@/lib/money';
import type { Budget } from '@/lib/types';

interface Line {
  categoryId: string;
  limit: string;
}
const inCents = (value: string) => Math.round(Number(cleanAmount(value)) * 100) || 0;

/** Adds in whole cents, so the check agrees with the server to the last digit. */
export const allocation = (total: string, lines: Line[]) => {
  const allocated = lines.reduce((sum, l) => sum + inCents(l.limit), 0);
  return { allocated: allocated / 100, left: (inCents(total) - allocated) / 100 };
};

function BudgetForm({ month, budget, onDone }: { month: string; budget: Budget | null; onDone: () => void }) {
  const { currency, money } = useFormat();
  const { data: categories = [] } = useCategories();
  const [total, setTotal] = useState(budget?.limit ?? '');
  const [lines, setLines] = useState<Line[]>(budget?.items.map((i) => ({ categoryId: i.category.id, limit: i.limit })) ?? []);
  const [submitted, setSubmitted] = useState(false);
  const { allocated, left } = allocation(total, lines);
  const unused = categories.filter((c) => c.type === 'EXPENSE' && !lines.some((l) => l.categoryId === c.id));

  const errorOf = (value: string) => {
    const result = amountField.safeParse(value);
    return submitted && !result.success ? result.error.issues[0]?.message : undefined;
  };
  const totalError = errorOf(total) ?? (left < 0 ? `The category limits add up to ${money(allocated)}, which is more than the total` : undefined);

  const save = useSave(
    () => {
      const body = { totalLimit: cleanAmount(total), items: lines.map((l) => ({ ...l, limit: cleanAmount(l.limit) })) };
      return budget ? api.put(`/budgets/${budget.id}`, body) : api.post('/budgets', { ...body, month });
    },
    {
      success: budget ? 'Budget updated' : 'Budget created',
      onSuccess: onDone,
      onError: (e) => toast.error(e instanceof ApiError && e.details[0] ? e.details[0].message : messageOf(e)),
    },
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if ([total, ...lines.map((l) => l.limit)].every((v) => amountField.safeParse(v).success) && left >= 0) save.mutate(undefined);
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-5">
      <Field label="Total for the month" error={totalError}>
        <MoneyInput currency={currency} value={total} onChange={(e) => setTotal(e.target.value)} />
      </Field>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">Category limits (optional)</legend>
        {lines.map((line, index) => {
          const category = categories.find((c) => c.id === line.categoryId);
          if (!category) return null;
          const error = errorOf(line.limit);
          return (
            <div key={line.categoryId}>
              <div className="grid grid-cols-[minmax(0,1fr)_8.5rem_2.25rem] items-center gap-2">
                <span className="flex min-w-0 items-center gap-2.5 text-sm">
                  <CategoryIcon icon={category.icon} color={category.color} className="size-8" />
                  <span className="truncate">{category.name}</span>
                </span>
                <MoneyInput
                  currency={currency}
                  aria-label={`Limit for ${category.name}`}
                  aria-invalid={error ? true : undefined}
                  value={line.limit}
                  onChange={(e) => setLines(lines.map((l, i) => (i === index ? { ...l, limit: e.target.value } : l)))}
                />
                <Button variant="ghost" size="icon-sm" aria-label={`Remove ${category.name}`} onClick={() => setLines(lines.filter((_, i) => i !== index))}>
                  <X />
                </Button>
              </div>
              {error && (
                <p role="alert" className="text-destructive mt-1 text-xs font-medium">
                  {error}
                </p>
              )}
            </div>
          );
        })}
        {unused.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="border-dashed">
                <Plus /> Add a category limit
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-72 overflow-y-auto">
              {unused.map((c) => (
                <DropdownMenuItem key={c.id} onSelect={() => setLines([...lines, { categoryId: c.id, limit: '' }])}>
                  <CategoryIcon icon={c.icon} color={c.color} className="size-6 [&_svg]:size-3.5" /> {c.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </fieldset>
      {lines.length > 0 && left >= 0 && Boolean(total) && (
        <p className="text-muted-foreground figures text-sm">
          {money(allocated)} given to categories, {money(left)} left for everything else.
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {budget ? 'Save changes' : 'Create budget'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function BudgetDialog({ open, month, budget, onClose }: { open: boolean; month: string; budget: Budget | null; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {budget ? 'Edit' : 'Plan'} {monthLabel(month)}
          </DialogTitle>
          <DialogDescription>You get a warning at 80% of a limit and an alert when you go over.</DialogDescription>
        </DialogHeader>
        <BudgetForm month={month} budget={budget} onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}
