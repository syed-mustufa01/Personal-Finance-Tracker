import { CalendarClock, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { RowsSkeleton } from '@/components/layout/PageSkeleton';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { RowMenu } from '@/components/shared/RowMenu';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Amount } from '@/features/transactions/Amount';
import { useFormat } from '@/hooks/useAuth';
import { useRecurring } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { FREQUENCIES } from '@/lib/labels';
import type { Frequency, Recurring } from '@/lib/types';
import { cn } from '@/lib/utils';
import { RecurringDialog } from './RecurringDialog';

const PER_MONTH: Record<Frequency, number> = { DAILY: 365.25 / 12, WEEKLY: 365.25 / 84, BIWEEKLY: 365.25 / 168, MONTHLY: 1, QUARTERLY: 1 / 3, YEARLY: 1 / 12 };
export const monthlyEquivalent = (rows: Pick<Recurring, 'type' | 'amount' | 'frequency' | 'isActive' | 'nextDate'>[], type: Recurring['type']) =>
  rows.filter((r) => r.type === type && r.isActive && r.nextDate).reduce((sum, r) => sum + Number(r.amount) * PER_MONTH[r.frequency], 0);

export default function RecurringPage() {
  const { date, money } = useFormat();
  const { data, error, refetch } = useRecurring();
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null);
  const [removing, setRemoving] = useState<Recurring | null>(null);
  const setActive = useSave(({ id, isActive }: { id: string; isActive: boolean }) => api.patch(`/recurring/${id}/status`, { isActive }));
  const remove = useSave((id: string) => api.delete(`/recurring/${id}`), { success: 'Schedule deleted', onSuccess: () => setRemoving(null) });

  return (
    <div className="grid gap-6">
      <PageHeader title="Recurring" description="Salaries, rent and subscriptions that are recorded for you on their due date.">
        <Button onClick={() => setEditing('new')}>
          <Plus /> New schedule
        </Button>
      </PageHeader>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <section className="bg-card rounded-lg border" aria-label="Schedules">
          {!data ? (
            <RowsSkeleton />
          ) : data.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Nothing repeats yet" action={<Button onClick={() => setEditing('new')}>Create a schedule</Button>}>
              Add your salary or rent once, and stop typing it in every month.
            </EmptyState>
          ) : (
            <>
              <p className="text-muted-foreground flex flex-wrap gap-x-6 gap-y-1 border-b px-5 py-4 text-sm">
                <span>
                  Coming in, about <strong className="text-foreground figures">{money(monthlyEquivalent(data, 'INCOME'))}</strong> a month
                </span>
                <span>
                  Going out, about <strong className="text-foreground figures">{money(monthlyEquivalent(data, 'EXPENSE'))}</strong> a month
                </span>
              </p>
              <ul className="divide-y">
                {data.map((r) => {
                  const ended = !r.nextDate;
                  const idle = ended || !r.isActive;
                  return (
                    <li key={r.id} className="flex items-center gap-3 py-3.5 pr-3 pl-5">
                      <CategoryIcon icon={r.category.icon} color={r.category.color} className={cn(idle && 'opacity-50')} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2">
                          <span className={cn('truncate text-sm font-semibold', idle && 'text-muted-foreground')}>{r.title}</span>
                          {ended ? <Badge>Ended</Badge> : !r.isActive && <Badge variant="warning">Paused</Badge>}
                        </p>
                        <p className="text-muted-foreground text-xs sm:text-sm">
                          {FREQUENCIES[r.frequency]}
                          <span className="hidden sm:inline">, {r.account.name}</span>
                          {!idle && <>, next {date(r.nextDate!)}</>}
                        </p>
                      </div>
                      <Amount value={r.amount} type={r.type} className={cn('text-sm', idle && 'text-muted-foreground')} />
                      <RowMenu label={`Actions for ${r.title}`}>
                        <DropdownMenuItem onSelect={() => setEditing(r)}>
                          <Pencil /> Edit
                        </DropdownMenuItem>
                        {!ended && (
                          <DropdownMenuItem onSelect={() => setActive.mutate({ id: r.id, isActive: !r.isActive })}>
                            {r.isActive ? <Pause /> : <Play />} {r.isActive ? 'Pause' : 'Resume'}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(r)}>
                          <Trash2 /> Delete
                        </DropdownMenuItem>
                      </RowMenu>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      )}

      <RecurringDialog open={editing !== null} schedule={editing === 'new' || !editing ? undefined : editing} onClose={() => setEditing(null)} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Stop and delete "${removing?.title ?? ''}"?`}
        description="No more entries will be added. The transactions it already recorded stay in your history."
        confirmLabel="Delete schedule"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  );
}
