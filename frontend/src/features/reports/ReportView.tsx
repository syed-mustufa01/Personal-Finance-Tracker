import { ChartPie, Gauge } from 'lucide-react';
import type { ReactNode } from 'react';
import { CategoryDonut } from '@/components/charts/CategoryDonut';
import { CashFlowChart, IncomeExpenseChart } from '@/components/charts/MonthCharts';
import { TrendChart } from '@/components/charts/TrendChart';
import { BudgetBadge } from '@/components/shared/BudgetBadge';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { Change } from '@/components/shared/Change';
import { Meter } from '@/components/shared/Meter';
import { Panel } from '@/components/shared/Panel';
import { EmptyState } from '@/components/shared/States';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useFormat } from '@/hooks/useAuth';
import { monthLabel } from '@/lib/dates';
import { formatPercent } from '@/lib/money';
import type { CategoryTotal, MonthTotal, Report } from '@/lib/types';
import { cn } from '@/lib/utils';

function Summary({ report: r }: { report: Report }) {
  const { money, date } = useFormat();
  const figures: { label: string; value: string; note: ReactNode; negative?: boolean }[] = [
    { label: 'Income', value: money(r.totals.income), note: <Change value={r.changes.income} /> },
    { label: 'Expenses', value: money(r.totals.expenses), note: <Change value={r.changes.expenses} goodWhen="down" /> },
    { label: 'Net cash flow', value: money(r.totals.net), note: <Change value={r.changes.net} />, negative: Number(r.totals.net) < 0 },
    { label: 'Savings rate', value: formatPercent(r.totals.savingsRate), note: <span className="text-muted-foreground text-xs font-medium">was {formatPercent(r.previous.totals.savingsRate)}</span> },
  ];
  return (
    <section aria-label="Summary" className="bg-card rounded-lg border">
      <dl className="grid grid-cols-2 lg:grid-cols-4 lg:divide-x">
        {figures.map((f, i) => (
          <div key={f.label} className={cn('min-w-0 px-5 py-5', i % 2 && 'max-lg:border-l', i > 1 && 'max-lg:border-t')}>
            <dt className="text-muted-foreground text-sm font-medium">{f.label}</dt>
            <dd>
              <span className={cn('figures mt-1 block truncate text-xl font-extrabold tracking-tight sm:text-2xl', f.negative && 'text-destructive')}>{f.value}</span>
              <span className="mt-1.5 block">{f.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-muted-foreground border-t px-5 py-3 text-sm">
        Compared with {date(r.previous.from)} to {date(r.previous.to)}. You spent {money(r.totals.averageDailySpending)} a day on average, and moved{' '}
        {money(r.totals.movedToSavings)} to savings goals, which is not counted as spending.
      </p>
    </section>
  );
}

function CategoryTable({ rows, goodWhen }: { rows: CategoryTotal[]; goodWhen: 'up' | 'down' }) {
  const { money } = useFormat();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Share</TableHead>
          <TableHead className="hidden text-right md:table-cell">Period before</TableHead>
          <TableHead className="text-right">Change</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((c) => (
          <TableRow key={c.id}>
            <TableCell className="py-2">
              <span className="flex items-center gap-3 font-medium">
                <CategoryIcon icon={c.icon} color={c.color} className="size-8" /> {c.name}
              </span>
            </TableCell>
            <TableCell className="figures text-right font-semibold">{money(c.amount)}</TableCell>
            <TableCell className="figures text-muted-foreground hidden text-right sm:table-cell">{formatPercent(c.share)}</TableCell>
            <TableCell className="figures text-muted-foreground hidden text-right md:table-cell">{money(c.previousAmount)}</TableCell>
            <TableCell className="text-right">{c.change === null ? <span className="text-muted-foreground text-xs">New</span> : <Change value={c.change} goodWhen={goodWhen} />}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function MonthTable({ months }: { months: MonthTotal[] }) {
  const { money } = useFormat();
  // Changes are worked out here from two rows the reader can see.
  const change = (now: string, before?: string) => (before && Number(before) ? ((Number(now) - Number(before)) / Number(before)) * 100 : null);
  const cell = (value: string, before: string | undefined, goodWhen: 'up' | 'down') => {
    const diff = change(value, before);
    return (
      <TableCell className="figures text-right">
        <span className="block font-semibold">{money(value)}</span>
        {diff !== null && <Change value={Math.round(diff * 10) / 10} goodWhen={goodWhen} />}
      </TableCell>
    );
  };
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Month</TableHead>
          <TableHead className="text-right">Income</TableHead>
          <TableHead className="text-right">Expenses</TableHead>
          <TableHead className="text-right">Net</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Savings rate</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {months
          .map((m, i) => ({ m, before: months[i - 1] }))
          .reverse()
          .map(({ m, before }) => (
            <TableRow key={m.month}>
              <TableCell className="font-medium whitespace-nowrap">{monthLabel(m.month)}</TableCell>
              {cell(m.income, before?.income, 'up')}
              {cell(m.expenses, before?.expenses, 'down')}
              <TableCell className={cn('figures text-right font-semibold', Number(m.net) < 0 && 'text-destructive')}>{money(m.net)}</TableCell>
              <TableCell className="figures text-muted-foreground hidden text-right sm:table-cell">{formatPercent(m.savingsRate)}</TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  );
}

function BudgetPerformance({ budgets }: { budgets: Report['budgets'] }) {
  const { money } = useFormat();
  if (!budgets.length) {
    return (
      <EmptyState icon={Gauge} title="No budgets in this period" className="py-8">
        Plan a month in the budget planner to compare it here.
      </EmptyState>
    );
  }
  const single = budgets.length === 1 ? budgets[0]! : null;
  const rows = single ? single.items.map((i) => ({ ...i, name: i.category.name })) : budgets.map((b) => ({ ...b, name: monthLabel(b.month) }));
  const kept = budgets.filter((b) => b.status !== 'EXCEEDED').length;
  return (
    <div className="grid gap-4">
      <p className="text-sm">
        {single ? (
          <span className="flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="figures">{money(single.spent)}</strong> of {money(single.limit)} spent
            </span>
            <BudgetBadge status={single.status} />
          </span>
        ) : (
          `You stayed within ${kept} of ${budgets.length} monthly budgets.`
        )}
      </p>
      <ul className="grid gap-3.5">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="text-muted-foreground figures shrink-0 text-xs">
                {money(r.spent)} of {money(r.limit)}
              </span>
            </div>
            <Meter percent={r.percentUsed} status={r.status} label={`${r.name} budget used`} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportView({ report: r }: { report: Report }) {
  const { money, date } = useFormat();
  const highest = r.expenseCategories[0];
  return (
    <div className="grid gap-6">
      <Summary report={r} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <Panel title="Income and expenses" description="By month">
          <IncomeExpenseChart months={r.months} />
        </Panel>
        <Panel title="Spending breakdown" description={highest && `Highest: ${highest.name}`}>
          {r.expenseCategories.length ? (
            <CategoryDonut categories={r.expenseCategories} total={r.totals.expenses} />
          ) : (
            <EmptyState icon={ChartPie} title="No spending in this period" />
          )}
        </Panel>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Income trend">
          <TrendChart months={r.months} measure="income" />
        </Panel>
        <Panel title="Expense trend">
          <TrendChart months={r.months} measure="expenses" />
        </Panel>
        <Panel title="Net cash flow">
          <CashFlowChart months={r.months} height={200} />
        </Panel>
      </div>
      {r.expenseCategories.length > 0 && (
        <Panel title="Spending by category" description="Highest first" padded={false}>
          <CategoryTable rows={r.expenseCategories} goodWhen="down" />
        </Panel>
      )}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <Panel title="Month to month" description="Changes compare with the month before" padded={false} className="self-start">
          <MonthTable months={r.months} />
        </Panel>
        <div className="grid content-start gap-6">
          <Panel title="Budget performance">
            <BudgetPerformance budgets={r.budgets} />
          </Panel>
          {r.largestExpenses.length > 0 && (
            <Panel title="Largest expenses" padded={false}>
              <ol className="divide-y border-t">
                {r.largestExpenses.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-4 px-5 py-2.5 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{t.title}</span>
                      <span className="text-muted-foreground text-xs">
                        {date(t.date)}, {t.category}
                      </span>
                    </span>
                    <span className="figures font-semibold">{money(t.amount)}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </div>
      </div>
      {r.incomeCategories.length > 0 && (
        <Panel title="Income by category" padded={false}>
          <CategoryTable rows={r.incomeCategories} goodWhen="up" />
        </Panel>
      )}
    </div>
  );
}
