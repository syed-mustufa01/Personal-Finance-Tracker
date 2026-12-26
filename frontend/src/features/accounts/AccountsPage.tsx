import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Archive, ArchiveRestore, ArrowLeftRight, ArrowRight, History, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { Panel } from '@/components/shared/Panel';
import { RowMenu } from '@/components/shared/RowMenu';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useFormat } from '@/hooks/useAuth';
import { useAccounts } from '@/hooks/useData';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { ACCOUNT_ICONS } from '@/lib/icons';
import { ACCOUNT_TYPES } from '@/lib/labels';
import type { Account, Page, Transfer } from '@/lib/types';
import { cn } from '@/lib/utils';
import { AccountDialog } from './AccountDialog';
import { ActivitySheet } from './ActivitySheet';
import { TransferDialog } from './TransferDialog';

function AccountRow({ account: a, onHistory, onEdit, onRemove }: { account: Account; onHistory: () => void; onEdit: () => void; onRemove: () => void }) {
  const { money } = useFormat();
  const archive = useSave(() => api.patch(`/accounts/${a.id}`, { isArchived: !a.isArchived }), { success: a.isArchived ? 'Account restored' : 'Account archived' });
  const Icon = ACCOUNT_ICONS[a.type];
  const balance = Number(a.balance);
  return (
    <li className="flex items-center gap-4 py-4 pr-3 pl-5">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-md text-white" style={{ backgroundColor: a.color }}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <button type="button" onClick={onHistory} className="focus-visible:ring-ring/45 line-clamp-2 rounded-sm text-left font-semibold outline-none hover:underline focus-visible:ring-[3px]">
            {a.name}
          </button>
          {a.isArchived && <Badge>Archived</Badge>}
        </p>
        <p className="text-muted-foreground figures truncate text-sm">
          {ACCOUNT_TYPES[a.type]}
          <span className="hidden sm:inline">, opened with {money(a.openingBalance)}</span>
        </p>
      </div>
      <p className="figures text-right font-bold sm:text-lg">
        {money(a.balance)}
        {a.type === 'CREDIT_CARD' && balance < 0 && <span className="text-muted-foreground block text-xs font-medium">owed</span>}
      </p>
      <RowMenu label={`Actions for ${a.name}`}>
        <DropdownMenuItem onSelect={onHistory}>
          <History /> History
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil /> Edit
        </DropdownMenuItem>
        {(a.hasActivity || a.isArchived) && (
          <DropdownMenuItem onSelect={() => archive.mutate(undefined)}>
            {a.isArchived ? <ArchiveRestore /> : <Archive />} {a.isArchived ? 'Restore' : 'Archive'}
          </DropdownMenuItem>
        )}
        {!a.hasActivity && (
          <DropdownMenuItem variant="destructive" onSelect={onRemove}>
            <Trash2 /> Delete
          </DropdownMenuItem>
        )}
      </RowMenu>
    </li>
  );
}

function Transfers({ canTransfer, onNew, onEdit }: { canTransfer: boolean; onNew: () => void; onEdit: (transfer: Transfer) => void }) {
  const { money, date } = useFormat();
  const [page, setPage] = useState(1);
  const [removing, setRemoving] = useState<Transfer | null>(null);
  const { data } = useQuery({
    queryKey: ['transfers', page],
    queryFn: () => api.get<Page<Transfer>>('/transfers', { page, pageSize: 8 }),
    placeholderData: keepPreviousData,
  });
  const remove = useSave((id: string) => api.delete(`/transfers/${id}`), { success: 'Transfer deleted', onSuccess: () => setRemoving(null) });
  return (
    <Panel title="Transfers" description="Not counted as income or spending" padded={false} className="self-start">
      {data?.data.length ? (
        <>
          <ul className="divide-y border-t">
            {data.data.map((t) => (
              <li key={t.id} className="flex items-center gap-3 py-2.5 pr-3 pl-5">
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm font-medium">
                    <span className="truncate">{t.fromAccount.name}</span>
                    <ArrowRight className="text-muted-foreground size-3.5 shrink-0" aria-label="to" />
                    <span className="truncate">{t.toAccount.name}</span>
                  </p>
                  <p className="text-muted-foreground truncate text-xs">
                    {date(t.date)}
                    {t.note && `, ${t.note}`}
                  </p>
                </div>
                <span className="figures text-sm font-semibold">{money(t.amount)}</span>
                <RowMenu label={`Actions for the transfer of ${date(t.date)}`}>
                  <DropdownMenuItem onSelect={() => onEdit(t)}>
                    <Pencil /> Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(t)}>
                    <Trash2 /> Delete
                  </DropdownMenuItem>
                </RowMenu>
              </li>
            ))}
          </ul>
          <Pagination meta={data.meta} onPage={setPage} noun="transfers" />
        </>
      ) : (
        <EmptyState icon={ArrowLeftRight} title="No transfers yet" action={canTransfer && <Button variant="outline" onClick={onNew}>Move money</Button>} className="border-t">
          {canTransfer ? 'Paying a card bill or taking out cash is a transfer.' : 'Add a second account to move money between them.'}
        </EmptyState>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Delete this transfer?"
        description={removing && `${money(removing.amount)} goes back from ${removing.toAccount.name} to ${removing.fromAccount.name}.`}
        confirmLabel="Delete transfer"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </Panel>
  );
}

export default function AccountsPage() {
  const { money } = useFormat();
  const { data: accounts, error, refetch } = useAccounts();
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [transfer, setTransfer] = useState<Transfer | 'new' | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Account | null>(null);
  const remove = useSave((id: string) => api.delete(`/accounts/${id}`), { success: 'Account deleted', onSuccess: () => setRemoving(null) });

  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!accounts) return <PageSkeleton />;
  const sum = (test: (balance: number) => boolean) => accounts.map((a) => Number(a.balance)).filter(test).reduce((a, b) => a + b, 0);
  const canTransfer = accounts.filter((a) => !a.isArchived).length > 1;
  const figures = [
    ['Total balance', sum(() => true)],
    ['What you have', sum((b) => b > 0)],
    ['What you owe', Math.abs(sum((b) => b < 0))],
  ] as const;

  return (
    <div className="grid gap-6">
      <PageHeader title="Accounts" description="Where your money is kept, and how it moves between places.">
        <Button variant="outline" disabled={!canTransfer} onClick={() => setTransfer('new')}>
          <ArrowLeftRight /> Transfer
        </Button>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add account
        </Button>
      </PageHeader>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <section aria-label="Your accounts" className="bg-card self-start rounded-lg border">
          <dl className="grid gap-x-6 gap-y-3 border-b px-5 py-5 sm:grid-cols-3">
            {figures.map(([label, value], i) => (
              <div key={label} className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="text-muted-foreground text-sm">{label}</dt>
                <dd className={cn('figures font-extrabold tracking-tight', i === 0 ? 'text-2xl' : 'text-lg sm:mt-1')}>{money(value)}</dd>
              </div>
            ))}
          </dl>
          {accounts.length ? (
            <ul className="divide-y">
              {accounts.map((a) => (
                <AccountRow key={a.id} account={a} onHistory={() => setHistoryId(a.id)} onEdit={() => setEditing(a)} onRemove={() => setRemoving(a)} />
              ))}
            </ul>
          ) : (
            <EmptyState icon={Plus} title="No accounts yet" action={<Button onClick={() => setEditing('new')}>Add an account</Button>}>
              Transactions need an account to belong to.
            </EmptyState>
          )}
        </section>
        <Transfers canTransfer={canTransfer} onNew={() => setTransfer('new')} onEdit={setTransfer} />
      </div>

      <AccountDialog open={editing !== null} account={editing === 'new' || !editing ? undefined : editing} onClose={() => setEditing(null)} />
      <TransferDialog open={transfer !== null} transfer={transfer === 'new' || !transfer ? undefined : transfer} onClose={() => setTransfer(null)} />
      <ActivitySheet account={accounts.find((a) => a.id === historyId) ?? null} onClose={() => setHistoryId(null)} />
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete ${removing?.name ?? ''}?`}
        description="It has no transactions, so nothing else changes."
        confirmLabel="Delete account"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  );
}
