import { motion } from 'framer-motion';
import { CircleCheckBig, Pencil, PiggyBank, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Meter } from '@/components/shared/Meter';
import { PageHeader } from '@/components/shared/PageHeader';
import { RowMenu } from '@/components/shared/RowMenu';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useFormat } from '@/hooks/useAuth';
import { useGoals } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { formatPercent } from '@/lib/money';
import type { Goal } from '@/lib/types';
import { GoalDialog } from './GoalDialog';
import { GoalSheet } from './GoalSheet';

interface CardProps {
  goal: Goal;
  onOpen: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onStatus: (status: Goal['status']) => void;
}

function GoalCard({ goal, onOpen, onEdit, onRemove, onStatus }: CardProps) {
  const { money, date } = useFormat();
  const done = goal.status === 'COMPLETED';
  const reached = Number(goal.remaining) === 0;
  const note = done
    ? 'Completed'
    : reached
      ? 'You have everything you need.'
      : goal.monthlyNeeded && goal.targetDate
        ? `Save ${money(goal.monthlyNeeded)} a month to get there by ${date(goal.targetDate)}.`
        : 'No target date.';
  return (
    <motion.li layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="bg-card flex flex-col rounded-lg border p-5">
      <div className="flex items-start gap-3">
        <CategoryIcon icon={goal.icon} color={goal.color} className="size-11 [&_svg]:size-5" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-bold">{goal.name}</h3>
          <p className="text-muted-foreground figures text-sm">Target {money(goal.targetAmount)}</p>
        </div>
        <RowMenu label={`Actions for ${goal.name}`} className="-mt-1 -mr-2">
          <DropdownMenuItem onSelect={onEdit}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => onStatus(done ? 'ACTIVE' : 'COMPLETED')}>
            {done ? <RotateCcw /> : <CircleCheckBig />} {done ? 'Reopen' : 'Mark as completed'}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={onRemove}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        </RowMenu>
      </div>
      <div className="mt-5 flex items-baseline justify-between gap-3">
        <p className="figures text-2xl font-extrabold tracking-tight">{money(goal.saved)}</p>
        <p className="figures text-sm font-semibold">{formatPercent(goal.percent, 0)}</p>
      </div>
      <Meter percent={goal.percent} label={`${goal.name} progress`} className="mt-2.5" />
      <p className="text-muted-foreground figures mt-2 text-sm">{reached ? 'Target reached' : `${money(goal.remaining)} to go`}</p>
      <p className="mt-3 mb-5 flex-1 text-sm">{done ? <Badge variant="positive"><CircleCheckBig aria-hidden /> {note}</Badge> : note}</p>
      {reached && !done ? (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={onOpen}>
            Details
          </Button>
          <Button onClick={() => onStatus('COMPLETED')}>Complete</Button>
        </div>
      ) : (
        <Button variant="outline" onClick={onOpen} aria-label={`${done ? 'See the history of' : 'Add money to'} ${goal.name}`}>
          {done ? 'See history' : 'Add money'}
        </Button>
      )}
    </motion.li>
  );
}

export default function GoalsPage() {
  const { money } = useFormat();
  const { data: goals, error, refetch } = useGoals();
  const [editing, setEditing] = useState<Goal | 'new' | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Goal | null>(null);
  const setStatus = useSave(({ id, status }: { id: string; status: Goal['status'] }) => api.patch(`/goals/${id}/status`, { status }));
  const remove = useSave((id: string) => api.delete(`/goals/${id}`), { success: 'Goal deleted', onSuccess: () => setRemoving(null) });

  const section = (title: string, list: Goal[]) =>
    list.length > 0 && (
      <section aria-label={title}>
        <h2 className="mb-3 text-lg font-bold">{title}</h2>
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              onOpen={() => setOpenId(g.id)}
              onEdit={() => setEditing(g)}
              onRemove={() => setRemoving(g)}
              onStatus={(status) => setStatus.mutate({ id: g.id, status })}
            />
          ))}
        </ul>
      </section>
    );

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!goals) return <PageSkeleton />;
  const total = goals.reduce((sum, g) => sum + Number(g.saved), 0);

  return (
    <div className="grid gap-6">
      <PageHeader title="Savings goals" description={goals.length ? `${money(total)} set aside in total. Saving moves money, it does not spend it.` : 'Put money aside for what matters.'}>
        <Button onClick={() => setEditing('new')}>
          <Plus /> New goal
        </Button>
      </PageHeader>
      {goals.length === 0 && (
        <div className="bg-card rounded-lg border">
          <EmptyState icon={PiggyBank} title="What are you saving for?" action={<Button onClick={() => setEditing('new')}>Create a goal</Button>}>
            An emergency fund is a good first one. Three months of expenses is a common target.
          </EmptyState>
        </div>
      )}
      {section('Active', goals.filter((g) => g.status === 'ACTIVE'))}
      {section('Completed', goals.filter((g) => g.status === 'COMPLETED'))}

      <GoalDialog open={editing !== null} goal={editing === 'new' || !editing ? undefined : editing} onClose={() => setEditing(null)} />
      <GoalSheet goalId={openId} onClose={() => setOpenId(null)} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete "${removing?.name ?? ''}"?`}
        description="The goal and its history are removed. Money that came from your accounts shows in their balances again."
        confirmLabel="Delete goal"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  );
}
