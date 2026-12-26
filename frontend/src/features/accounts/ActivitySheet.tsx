import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, History, type LucideIcon, PiggyBank, X } from 'lucide-react';
import { useState } from 'react';
import { RowsSkeleton } from '@/components/layout/PageSkeleton';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useFormat } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import type { Account, Activity, Page } from '@/lib/types';
import { cn } from '@/lib/utils';

const KINDS: Record<Activity['kind'], { icon: LucideIcon; label: string }> = {
  INCOME: { icon: ArrowDownLeft, label: 'Income' },
  EXPENSE: { icon: ArrowUpRight, label: 'Expense' },
  TRANSFER_IN: { icon: ArrowLeftRight, label: 'Transfer' },
  TRANSFER_OUT: { icon: ArrowLeftRight, label: 'Transfer' },
  SAVED: { icon: PiggyBank, label: 'Savings' },
  WITHDRAWN: { icon: PiggyBank, label: 'Savings' },
};

function ActivityList({ account }: { account: Account }) {
  const { money, date } = useFormat();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery({
    queryKey: ['accounts', account.id, 'activity', page],
    queryFn: () => api.get<Page<Activity>>(`/accounts/${account.id}/activity`, { page, pageSize: 25 }),
    placeholderData: keepPreviousData,
  });
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <RowsSkeleton rows={8} />;
  if (!data.data.length) {
    return (
      <EmptyState icon={History} title="No movements yet">
        The balance is still the opening balance of {money(account.openingBalance)}.
      </EmptyState>
    );
  }
  return (
    <>
      <ul className="flex-1 divide-y">
        {data.data.map((a) => {
          const { icon: Icon, label } = KINDS[a.kind];
          const positive = Number(a.change) > 0;
          return (
            <li key={`${a.kind}-${a.id}`} className="flex items-center gap-3 px-5 py-3">
              <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{a.title}</p>
                <p className="text-muted-foreground text-xs">
                  {date(a.date)}, {label}
                </p>
              </div>
              <div className="figures text-right">
                <p className={cn('text-sm font-semibold', positive && 'text-positive')}>
                  {positive ? '+' : '−'}
                  {money(Math.abs(Number(a.change)))}
                </p>
                <p className="text-muted-foreground text-xs">
                  <span className="sr-only">Balance after: </span>
                  {money(a.balanceAfter)}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
      <Pagination meta={data.meta} onPage={setPage} noun="movements" />
    </>
  );
}

export function ActivitySheet({ account, onClose }: { account: Account | null; onClose: () => void }) {
  const { money } = useFormat();
  return (
    <Sheet open={Boolean(account)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="overflow-y-auto">
        <Button variant="ghost" size="icon-sm" className="absolute top-3.5 right-3.5" aria-label="Close" onClick={onClose}>
          <X />
        </Button>
        {account && (
          <>
            <div className="border-b p-5 pr-14">
              <SheetTitle className="text-lg font-bold">{account.name}</SheetTitle>
              <SheetDescription className="figures text-muted-foreground text-sm">Balance {money(account.balance)}, with what it was after each movement</SheetDescription>
            </div>
            <ActivityList key={account.id} account={account} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
