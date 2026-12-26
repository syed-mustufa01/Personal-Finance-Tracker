import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ColorDot } from '@/components/shared/CategoryIcon';
import { Change } from '@/components/shared/Change';
import { LabelSelect } from '@/components/shared/EntitySelects';
import { Skeleton } from '@/components/ui/skeleton';
import { useFormat } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { categoryFill } from '@/lib/color';
import { presetRange, RANGE_LABELS, type RangePreset } from '@/lib/dates';
import { formatPercent } from '@/lib/money';
import type { Report, TransactionType } from '@/lib/types';

/** Above the income and expense lists: how much, how it compares and where it comes from or goes to. */
export function TypeSummary({ type }: { type: TransactionType }) {
  const [preset, setPreset] = useState<RangePreset>('this-month');
  const { today, money } = useFormat();
  const range = presetRange(preset, today);
  const { data } = useQuery({ queryKey: ['reports', 'custom', range], queryFn: () => api.get<Report>('/reports/custom', { ...range }) });
  const income = type === 'INCOME';
  const categories = data?.[income ? 'incomeCategories' : 'expenseCategories'] ?? [];
  const top = categories.slice(0, 5);

  return (
    <section aria-label={income ? 'Income summary' : 'Spending summary'} className="bg-card grid gap-6 rounded-lg border p-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center">
      <div>
        <LabelSelect labels={RANGE_LABELS} value={preset} onChange={setPreset} size="sm" className="w-40" aria-label="Period" />
        {data ? (
          <>
            <p className="figures mt-4 text-3xl font-extrabold tracking-tight">{money(income ? data.totals.income : data.totals.expenses)}</p>
            <p className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-1.5 text-sm">
              <Change value={income ? data.changes.income : data.changes.expenses} goodWhen={income ? 'up' : 'down'} />
              against {money(income ? data.previous.totals.income : data.previous.totals.expenses)} in the period before
            </p>
          </>
        ) : (
          <Skeleton className="mt-4 h-14 w-52" />
        )}
      </div>
      {data ? (
        top.length ? (
          <div>
            <div className="flex h-3 gap-0.5" aria-hidden>
              {categories.map((c) => (
                <div key={c.id} className="min-w-1 first:rounded-l-full last:rounded-r-full" style={{ flexGrow: c.share, flexBasis: 0, backgroundColor: categoryFill(c.color) }} />
              ))}
            </div>
            <ul className="mt-4 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              {top.map((c) => (
                <li key={c.id} className="flex items-center gap-2">
                  <ColorDot color={c.color} />
                  <span className="truncate">{c.name}</span>
                  <span className="text-muted-foreground figures ml-auto">{formatPercent(c.share, 0)}</span>
                  <span className="figures font-semibold">{money(c.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">Nothing recorded in this period yet.</p>
        )
      ) : (
        <Skeleton className="h-24" />
      )}
    </section>
  );
}
