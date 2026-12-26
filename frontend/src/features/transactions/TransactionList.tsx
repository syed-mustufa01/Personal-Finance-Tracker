import { ArrowDown, ArrowUp, ChevronsUpDown, NotebookPen, Pencil, Repeat, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { RowMenu } from '@/components/shared/RowMenu';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip } from '@/components/ui/tooltip';
import { useFormat } from '@/hooks/useAuth';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSave } from '@/hooks/useSave';
import { api } from '@/lib/api';
import { PAYMENT_METHODS } from '@/lib/labels';
import type { Transaction } from '@/lib/types';
import { Amount } from './Amount';
import type { Sort, TransactionFilters } from './filters';
import { useTransactionDialog } from './TransactionDialog';

interface ListProps {
  rows: Transaction[];
  sort: Sort;
  order: TransactionFilters['order'];
  onSort: (sort: Sort) => void;
}

function Marks({ transaction: t }: { transaction: Transaction }) {
  return (
    <>
      {t.recurringId && (
        <Tooltip label="Recorded by a recurring schedule">
          <Repeat className="text-muted-foreground size-3.5 shrink-0" aria-label="Recurring" />
        </Tooltip>
      )}
      {t.notes && (
        <Tooltip label={t.notes}>
          <NotebookPen className="text-muted-foreground size-3.5 shrink-0" aria-label={`Notes: ${t.notes}`} />
        </Tooltip>
      )}
    </>
  );
}

export function TransactionList({ rows, sort, order, onSort }: ListProps) {
  const { date, money } = useFormat();
  const { openEdit } = useTransactionDialog();
  const [removing, setRemoving] = useState<Transaction | null>(null);
  const isWide = useMediaQuery('(min-width: 768px)');
  const remove = useSave((id: string) => api.delete(`/transactions/${id}`), { success: 'Transaction deleted', onSuccess: () => setRemoving(null) });

  const menu = (t: Transaction) => (
    <RowMenu label={`Actions for ${t.title}`}>
      <DropdownMenuItem onSelect={() => openEdit(t)}>
        <Pencil /> Edit
      </DropdownMenuItem>
      <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(t)}>
        <Trash2 /> Delete
      </DropdownMenuItem>
    </RowMenu>
  );

  const heading = (key: Sort, label: string, right = false) => {
    const active = sort === key;
    const Icon = !active ? ChevronsUpDown : order === 'asc' ? ArrowUp : ArrowDown;
    return (
      <TableHead aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'} className={right ? 'text-right' : undefined}>
        <button type="button" onClick={() => onSort(key)} className="hover:text-foreground focus-visible:ring-ring/45 inline-flex h-8 items-center gap-1 rounded-sm outline-none focus-visible:ring-[3px]">
          {label} <Icon className="size-3.5" aria-hidden />
        </button>
      </TableHead>
    );
  };

  return (
    <>
      {isWide ? (
        <Table>
          <TableHeader>
            <TableRow>
              {heading('title', 'Title')}
              <TableHead>Category</TableHead>
              <TableHead className="hidden xl:table-cell">Account</TableHead>
              {heading('date', 'Date')}
              {heading('amount', 'Amount', true)}
              <TableHead className="w-12">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={t.id} className="hover:bg-accent/50 transition-colors">
                <TableCell className="max-w-72">
                  <span className="flex items-center gap-3">
                    <CategoryIcon icon={t.category.icon} color={t.category.color} />
                    <span className="truncate font-semibold">{t.title}</span>
                    <Marks transaction={t} />
                  </span>
                </TableCell>
                <TableCell className="text-muted-foreground whitespace-nowrap">{t.category.name}</TableCell>
                <TableCell className="hidden whitespace-nowrap xl:table-cell">
                  {t.account.name}
                  <span className="text-muted-foreground block text-xs">{PAYMENT_METHODS[t.paymentMethod]}</span>
                </TableCell>
                <TableCell className="text-muted-foreground figures whitespace-nowrap">{date(t.date)}</TableCell>
                <TableCell className="text-right">
                  <Amount value={t.amount} type={t.type} />
                </TableCell>
                <TableCell className="py-1.5">{menu(t)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <ul className="divide-y border-t">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center gap-3 py-3 pr-2 pl-4">
              <CategoryIcon icon={t.category.icon} color={t.category.color} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">{t.title}</span>
                  <Marks transaction={t} />
                </p>
                <p className="text-muted-foreground truncate text-xs">
                  {date(t.date)}, {t.category.name}
                </p>
              </div>
              <Amount value={t.amount} type={t.type} className="text-sm" />
              {menu(t)}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title="Delete this transaction?"
        description={removing && `"${removing.title}" for ${money(removing.amount)} will be removed, and the balance of ${removing.account.name} will change. This cannot be undone.`}
        confirmLabel="Delete transaction"
        pending={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </>
  );
}
