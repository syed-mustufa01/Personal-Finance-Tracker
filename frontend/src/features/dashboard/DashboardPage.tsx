import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowRight, ChartPie, Gauge, PiggyBank, Plus, ReceiptText } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Link } from 'react-router';
import { CategoryDonut } from '@/components/charts/CategoryDonut';
import { CashFlowChart, IncomeExpenseChart } from '@/components/charts/MonthCharts';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { BudgetBadge } from '@/components/shared/BudgetBadge';
import { CategoryIcon } from '@/components/shared/CategoryIcon';
import { Meter } from '@/components/shared/Meter';
import { PageHeader } from '@/components/shared/PageHeader';
import { Panel } from '@/components/shared/Panel';
import { type RangeChoice, RangePicker, resolveRange } from '@/components/shared/RangePicker';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Amount } from '@/features/transactions/Amount';
import { useTransactionDialog } from '@/features/transactions/TransactionDialog';
import { useFormat, useUser } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { dayAndMonth, monthLabel } from '@/lib/dates';
import { formatPercent } from '@/lib/money';
import type { Budget, Dashboard, Goal, Transaction } from '@/lib/types';
import { cn } from '@/lib/utils';
import { BalancePanel } from './BalancePanel';

const MoreLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="text-primary focus-visible:ring-ring/45 inline-flex items-center gap-1 rounded-sm text-sm font-semibold outline-none hover:underline focus-visible:ring-[3px]">
    {children} <ArrowRight className="size-3.5" aria-hidden />
  </Link>
);

function RecentTransactions({ rows }: { rows: Transaction[] }) {
  const { openNew } = useTransactionDialog();
  return (
    <Panel title="Recent transactions" action={rows.length > 0 && <MoreLink to="/transactions">See all</MoreLink>} padded={false}>
      {rows.length ? (
        <ul className="divide-y border-t">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-5 py-2.5">
              <CategoryIcon icon={t.category.icon} color={t.category.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{t.title}</p>
                <p className="text-muted-foreground truncate text-xs">
                  {dayAndMonth(t.date)}, {t.account.name}
                </p>
              </div>
              <Amount value={t.amount} type={t.type} className="text-sm" />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={ReceiptText} title="No transactions yet" action={<Button onClick={() => openNew()}>Add your first</Button>}>
          Your latest income and expenses will show here.
        </EmptyState>
      )}
    </Panel>
  );
}

function BudgetProgress({ budget, month }: { budget: Budget | null; month: string }) {
  const { money } = useFormat();
  // The ones closest to their limit are the ones worth seeing.
  const items = budget ? [...budget.items].sort((a, b) => b.percentUsed - a.percentUsed).slice(0, 4) : [];
  return (
    <Panel title={`${monthLabel(month)} budget`} action={budget && <MoreLink to="/budgets">Budget planner</MoreLink>}>
      {budget ? (
        <div className="grid gap-5">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm">
                <strong className="figures text-lg">{money(budget.spent)}</strong> <span className="text-muted-foreground">of {money(budget.limit)}</span>
              </p>
              <BudgetBadge status={budget.status} />
            </div>
            <Meter percent={budget.percentUsed} status={budget.status} label="Total budget used" className="h-2.5" />
          </div>
          <ul className="grid gap-3.5">
            {items.map((i) => (
              <li key={i.id}>
                <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">{i.category.name}</span>
                  <span className={cn('figures shrink-0 text-xs', i.status === 'EXCEEDED' ? 'text-destructive font-semibold' : 'text-muted-foreground')}>
                    {Number(i.remaining) < 0 ? `${money(-Number(i.remaining))} over` : `${money(i.remaining)} left`}
                  </span>
                </div>
                <Meter percent={i.percentUsed} status={i.status} label={`${i.category.name} budget used`} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <EmptyState icon={Gauge} title="No budget this month" action={<Button asChild variant="outline"><Link to="/budgets">Plan a budget</Link></Button>} className="py-6">
          Set limits and get a warning before you reach them.
        </EmptyState>
      )}
    </Panel>
  );
}

function GoalProgress({ goals }: { goals: Goal[] }) {
  const { money } = useFormat();
  return (
    <Panel title="Savings goals" action={goals.length > 0 && <MoreLink to="/goals">All goals</MoreLink>}>
      {goals.length ? (
        <ul className="grid gap-4">
          {goals.slice(0, 4).map((g) => (
            <li key={g.id} className="flex items-center gap-3">
              <CategoryIcon icon={g.icon} color={g.color} />
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm font-semibold">{g.name}</span>
                  <span className="figures text-sm font-semibold">{formatPercent(g.percent, 0)}</span>
                </div>
                <Meter percent={g.percent} label={`${g.name} progress`} />
                <p className="text-muted-foreground figures mt-1.5 text-xs">
                  {money(g.saved)} of {money(g.targetAmount)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={PiggyBank} title="No active goals" action={<Button asChild variant="outline"><Link to="/goals">Set a goal</Link></Button>} className="py-6">
          Save towards something and follow it here.
        </EmptyState>
      )}
    </Panel>
  );
}

export default function DashboardPage() {
  const user = useUser();
  const { today } = useFormat();
  const { openNew } = useTransactionDialog();
  const [choice, setChoice] = useState<RangeChoice>({ preset: 'this-month' });
  const range = resolveRange(choice, today);
  const { data, error, isPlaceholderData, refetch } = useQuery({
    queryKey: ['dashboard', range],
    queryFn: () => api.get<Dashboard>('/dashboard', { ...range }),
    placeholderData: keepPreviousData,
  });

  if (error && !data) return <ErrorState error={error} onRetry={() => void refetch()} />;
  if (!data) return <PageSkeleton />;
  const [firstName] = user.name.split(' ');

  return (
    <div className={cn('grid gap-6 transition-opacity', isPlaceholderData && 'opacity-70')} aria-busy={isPlaceholderData}>
      <PageHeader title="Dashboard" description={`Hello ${firstName}. Here is where your money stands.`}>
        <RangePicker value={choice} onChange={setChoice} />
        <Button className="lg:hidden" onClick={() => openNew()}>
          <Plus /> Add transaction
        </Button>
      </PageHeader>

      <BalancePanel data={data} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <Panel title="Income and expenses" description="By month">
          <IncomeExpenseChart months={data.months} />
        </Panel>
        <Panel title="Spending by category">
          {data.expenseCategories.length ? (
            <CategoryDonut categories={data.expenseCategories} total={data.totals.expenses} />
          ) : (
            <EmptyState icon={ChartPie} title="No spending in this period">
              Choose other dates, or add an expense.
            </EmptyState>
          )}
        </Panel>
        <Panel title="Monthly cash flow" description="What was left after expenses">
          <CashFlowChart months={data.months} height={230} />
        </Panel>
        <BudgetProgress budget={data.budget} month={today.slice(0, 7)} />
        <RecentTransactions rows={data.recentTransactions} />
        <GoalProgress goals={data.goals} />
      </div>
    </div>
  );
}
