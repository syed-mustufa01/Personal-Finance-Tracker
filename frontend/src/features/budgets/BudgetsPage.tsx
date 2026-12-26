import { CopyPlus, Gauge, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { BudgetBadge } from '@/components/shared/BudgetBadge';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Meter } from '@/components/shared/Meter';
import { MonthStepper } from '@/components/shared/MonthStepper';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { useFormat } from '@/hooks/useAuth';
import { useBudget, useBudgets } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { monthEnd, monthLabel, shiftMonth } from '@/lib/dates';
import { formatPercent } from '@/lib/money';
import type { Budget, BudgetSummary } from '@/lib/types';
import { cn } from '@/lib/utils';
import { BudgetDialog } from './BudgetDialog';

function Overview({ budget, today }: { budget: Budget; today: string }) {
  const { money } = useFormat();
  const left = Number(budget.remaining);
  const isCurrent = budget.month === today.slice(0, 7);
  const daysLeft = Number(monthEnd(budget.month).slice(8)) - Number(today.slice(8)) + 1;
  return (
    <section aria-label="Total budget" className="bg-card rounded-lg border p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-muted-foreground text-sm font-medium">{left < 0 ? 'Over budget by' : 'Left to spend'}</p>
          <p className={cn('figures mt-1 text-4xl font-extrabold tracking-tight', left < 0 && 'text-destructive')}>{money(Math.abs(left))}</p>
        </div>
        <BudgetBadge status={budget.status} />
      </div>
      <Meter percent={budget.percentUsed} status={budget.status} label="Total budget used" className="mt-5 h-3" />
      <p className="text-muted-foreground figures mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-sm">
        <span>
          <strong className="text-foreground">{money(budget.spent)}</strong> spent of {money(budget.limit)} ({formatPercent(budget.percentUsed)})
        </span>
        {isCurrent && left > 0 && (
          <span>
            About <strong className="text-foreground">{money(left / daysLeft)}</strong> a day for {daysLeft} more {daysLeft === 1 ? 'day' : 'days'}
          </span>
        )}
      </p>
    </section>
  );
}

function CategoryLimits({ budget, onEdit }: { budget: Budget; onEdit: () => void }) {
  const { money } = useFormat();
  return (
    <Panel title="Category limits" description={`${money(budget.allocated)} of the total is given to categories`} padded={false}>
      {budget.items.length ? (
        <ul className="divide-y border-t">
          {budget.items.map((i) => (
            <li key={i.id} className="flex gap-4 px-5 py-4">
              <CategoryIcon icon={i.category.icon} color={i.category.color} className="mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="font-semibold">{i.category.name}</p>
                  <BudgetBadge status={i.status} />
                </div>
                <Meter percent={i.percentUsed} status={i.status} label={`${i.category.name} budget used`} className="my-2.5" />
                <p className="text-muted-foreground figures flex flex-wrap justify-between gap-x-4 text-sm">
                  <span>
                    <strong className="text-foreground">{money(i.spent)}</strong> of {money(i.limit)}
                  </span>
                  <span className={cn(i.status === 'EXCEEDED' && 'text-destructive font-semibold')}>
                    {Number(i.remaining) < 0 ? `${money(-Number(i.remaining))} over` : `${money(i.remaining)} left`}
                  </span>
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Gauge} title="Only a total so far" action={<Button variant="outline" onClick={onEdit}>Add category limits</Button>}>
          Limits per category show where the month is going.
        </EmptyState>
      )}
      {Number(budget.otherSpending) > 0 && budget.items.length > 0 && (
        <p className="text-muted-foreground figures border-t px-5 py-3 text-sm">
          <strong className="text-foreground">{money(budget.otherSpending)}</strong> went to categories without a limit.
        </p>
      )}
    </Panel>
  );
}

function History({ budgets, month, onSelect }: { budgets: BudgetSummary[]; month: string; onSelect: (month: string) => void }) {
  const { money } = useFormat();
  if (!budgets.length) return null;
  return (
    <Panel title="Monthly budgets" description="Planned and actual, newest first" padded={false} className="self-start">
      <ul className="divide-y border-t">
        {budgets.slice(0, 12).map((b) => (
          <li key={b.id}>
            <button
              type="button"
              onClick={() => onSelect(b.month)}
              aria-current={b.month === month ? 'true' : undefined}
              className={cn('hover:bg-accent/60 focus-visible:bg-accent w-full px-5 py-3 text-left transition-colors outline-none', b.month === month && 'bg-accent')}
            >
              <span className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-semibold">{monthLabel(b.month)}</span>
                <span className="figures text-muted-foreground text-xs">
                  {money(b.spent)} of {money(b.limit)}
                </span>
              </span>
              <Meter percent={b.percentUsed} status={b.status} label={`${monthLabel(b.month)} budget used`} className="mt-2 h-1.5" />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export default function BudgetsPage() {
  const { today } = useFormat();
  const [params, setParams] = useSearchParams();
  const thisMonth = today.slice(0, 7);
  const asked = params.get('month') ?? '';
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : thisMonth;
  const setMonth = (next: string) => setParams(next === thisMonth ? {} : { month: next }, { replace: true });

  const { data: budget, error, refetch, isPending } = useBudget(month);
  const { data: budgets = [] } = useBudgets();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const copy = useSave(() => api.post(`/budgets/month/${month}/copy-previous`), { success: `Budget for ${monthLabel(month)} created` });
  const remove = useSave((id: string) => api.delete(`/budgets/${id}`), { success: 'Budget deleted', onSuccess: () => setRemoving(false) });
  const hasEarlier = budgets.some((b) => b.month < month);

  return (
    <div className="grid gap-6">
      <PageHeader title="Budget planner" description="Decide what the month may cost, and see how it is going.">
        <MonthStepper month={month} onChange={setMonth} max={shiftMonth(thisMonth, 12)} />
        {budget && (
          <>
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil /> Edit
            </Button>
            <Button variant="outline" size="icon" aria-label="Delete budget" onClick={() => setRemoving(true)}>
              <Trash2 />
            </Button>
          </>
        )}
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isPending ? (
        <PageSkeleton />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid content-start gap-6">
            {budget ? (
              <>
                <Overview budget={budget} today={today} />
                <CategoryLimits budget={budget} onEdit={() => setEditing(true)} />
              </>
            ) : (
              <div className="bg-card rounded-lg border">
                <EmptyState
                  icon={Gauge}
                  title={`No budget for ${monthLabel(month)}`}
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button onClick={() => setEditing(true)}>
                        <Plus /> Create budget
                      </Button>
                      {hasEarlier && (
                        <Button variant="outline" loading={copy.isPending} onClick={() => copy.mutate(undefined)}>
                          <CopyPlus /> Copy the last one
                        </Button>
                      )}
                    </div>
                  }
                >
                  Set a total, and limits for the categories you want to watch.
                </EmptyState>
              </div>
            )}
          </div>
          <History budgets={budgets} month={month} onSelect={setMonth} />
        </div>
      )}

      <BudgetDialog key={month} open={editing} month={month} budget={budget ?? null} onClose={() => setEditing(false)} />
      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title={`Delete the budget for ${monthLabel(month)}?`}
        description="The limits are removed. Your transactions are not affected."
        confirmLabel="Delete budget"
        pending={remove.isPending}
        onConfirm={() => budget && remove.mutate(budget.id)}
      />
    </div>
  );
}
