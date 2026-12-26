import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Download, Plus, ReceiptText, Search, SearchX, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { RowsSkeleton } from '@/components/layout/PageSkeleton';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useFormat } from '@/hooks/useAuth';
import { useDebounced } from '@/hooks/useDebounced';
import { useDownload } from '@/hooks/useDownload';
import { api } from '@/lib/api';
import type { TransactionPage, TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';
import { FilterPanel } from './FilterPanel';
import { countFilters, type Sort, useTransactionFilters } from './filters';
import { useTransactionDialog } from './TransactionDialog';
import { TransactionList } from './TransactionList';
import { TypeSummary } from './TypeSummary';

const COPY = {
  ALL: { title: 'Transactions', description: 'Everything you earned and spent, in one list.', add: 'Add transaction' },
  INCOME: { title: 'Income', description: 'Money coming in, and where it comes from.', add: 'Add income' },
  EXPENSE: { title: 'Expenses', description: 'Money going out, and what it goes to.', add: 'Add expense' },
};

function SearchBox({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value);
  const settled = useDebounced(text);
  useEffect(() => {
    if (settled !== value) onChange(settled);
    // Only typing should trigger a search, not a filter that changes elsewhere.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settled]);
  return (
    <div className="relative min-w-48 flex-1">
      <Search className="text-muted-foreground pointer-events-none absolute top-3 left-3 size-4" aria-hidden />
      <Input type="search" aria-label="Search transactions" placeholder="Search title, notes or category" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} className="pl-9" />
    </div>
  );
}

export default function TransactionsPage({ type }: { type?: TransactionType }) {
  const copy = COPY[type ?? 'ALL'];
  const { money } = useFormat();
  const { openNew } = useTransactionDialog();
  const { filters, update, clear } = useTransactionFilters(type);
  const active = countFilters(filters);
  const [showFilters, setShowFilters] = useState(active > 0);
  const [resets, setResets] = useState(0);
  const { page, ...query } = filters;

  const { data, error, isPlaceholderData, refetch } = useQuery({
    queryKey: ['transactions', filters],
    queryFn: () => api.get<TransactionPage>('/transactions', { ...query, page }),
    placeholderData: keepPreviousData,
  });
  const download = useDownload();

  const clearAll = () => {
    clear();
    setResets(resets + 1);
  };
  const sortBy = (sort: Sort) =>
    update({ sort, order: filters.sort === sort ? (filters.order === 'desc' ? 'asc' : 'desc') : sort === 'title' ? 'asc' : 'desc' });
  const isFiltered = active > 0 || Boolean(filters.search) || (!type && Boolean(filters.type));

  return (
    <div className="grid gap-6">
      <PageHeader title={copy.title} description={copy.description}>
        <Button variant="outline" loading={download.isPending} disabled={!data?.meta.total} onClick={() => download.mutate({ path: '/transactions/export', query, filename: `${copy.title.toLowerCase()}.csv` })}>
          <Download /> Export CSV
        </Button>
        {/* On wide screens the top bar already has this button. */}
        <Button className={cn(!type && 'lg:hidden')} onClick={() => openNew(type)}>
          <Plus /> {copy.add}
        </Button>
      </PageHeader>

      {type && <TypeSummary type={type} />}

      <section aria-label="Transaction list" className="bg-card min-w-0 rounded-lg border">
        <div className="flex flex-wrap items-center gap-2 px-5 py-4">
          <SearchBox key={resets} value={filters.search} onChange={(search) => update({ search })} />
          {!type && (
            <Tabs value={filters.type || 'ALL'} onValueChange={(v) => update({ type: v === 'ALL' ? '' : (v as TransactionType), categoryIds: '' })} className="max-sm:order-last max-sm:w-full">
              <TabsList className="max-sm:w-full" aria-label="Type">
                <TabsTrigger value="ALL">All</TabsTrigger>
                <TabsTrigger value="INCOME">Income</TabsTrigger>
                <TabsTrigger value="EXPENSE">Expenses</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          <Button variant="outline" aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            <SlidersHorizontal /> Filters {active > 0 && <Badge variant="positive">{active}</Badge>}
          </Button>
        </div>
        {showFilters && <FilterPanel filters={filters} update={update} onClear={clearAll} />}

        {error ? (
          <div className="p-5">
            <ErrorState error={error} onRetry={() => void refetch()} />
          </div>
        ) : !data ? (
          <RowsSkeleton rows={8} />
        ) : data.data.length === 0 ? (
          isFiltered || page > 1 ? (
            <EmptyState icon={SearchX} title="No transactions match" action={<Button variant="outline" onClick={clearAll}>Clear search and filters</Button>} className="border-t">
              Try fewer words, or a wider range.
            </EmptyState>
          ) : (
            <EmptyState icon={ReceiptText} title="Nothing here yet" action={<Button onClick={() => openNew(type)}>{copy.add}</Button>} className="border-t">
              Add the first one and your balances and reports start to fill in.
            </EmptyState>
          )
        ) : (
          <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')} aria-busy={isPlaceholderData}>
            <p className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1 px-5 pb-3 text-sm">
              <span>{isFiltered ? 'Matching entries' : 'All dates'}</span>
              {type !== 'EXPENSE' && filters.type !== 'EXPENSE' && (
                <span>
                  Income <strong className="text-foreground figures">{money(data.totals.income)}</strong>
                </span>
              )}
              {type !== 'INCOME' && filters.type !== 'INCOME' && (
                <span>
                  Expenses <strong className="text-foreground figures">{money(data.totals.expenses)}</strong>
                </span>
              )}
            </p>
            <TransactionList rows={data.data} sort={filters.sort} order={filters.order} onSort={sortBy} />
            <Pagination meta={data.meta} onPage={(p) => update({ page: p })} noun={data.meta.total === 1 ? 'transaction' : 'transactions'} />
          </div>
        )}
      </section>
    </div>
  );
}
