import { Link } from 'react-router';
import { BalanceChart } from '@/components/charts/BalanceChart';
import { Change } from '@/components/shared/Change';
import { useFormat } from '@/hooks/useAuth';
import { ACCOUNT_ICONS } from '@/lib/icons';
import { formatPercent } from '@/lib/money';
import type { Dashboard } from '@/lib/types';
import { cn } from '@/lib/utils';

/** The current state on navy, and beside it what happened in the chosen period. */
export function BalancePanel({ data }: { data: Dashboard }) {
  const { money, date } = useFormat();
  const accounts = data.accounts.filter((a) => !a.isArchived);
  const { totals, changes, previous } = data;
  const lines = [
    { label: 'Total income', value: totals.income, change: changes.income, goodWhen: 'up' },
    { label: 'Total expenses', value: totals.expenses, change: changes.expenses, goodWhen: 'down' },
  ] as const;
  return (
    <section aria-label="Overview" className="grid overflow-hidden rounded-xl border xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
      <div className="bg-navy text-navy-foreground flex min-w-0 flex-col p-5 sm:p-7">
        <p className="text-navy-muted text-sm font-medium">Total balance today</p>
        <p className="figures mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{money(data.totalBalance)}</p>
        <div className="mt-4 flex-1">
          <BalanceChart points={data.balanceTrend} />
        </div>
        <ul className="border-navy-line mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t pt-4 md:grid-cols-4">
          {accounts.slice(0, 4).map((a) => {
            const Icon = ACCOUNT_ICONS[a.type];
            return (
              <li key={a.id} className="min-w-0">
                <span className="text-navy-muted flex items-center gap-1.5 text-xs">
                  <Icon className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{a.name}</span>
                </span>
                <span className="figures text-sm font-semibold">{money(a.balance)}</span>
              </li>
            );
          })}
        </ul>
        {accounts.length > 4 && (
          <Link to="/accounts" className="text-mint mt-3 w-fit text-sm font-semibold hover:underline">
            {accounts.length - 4} more
          </Link>
        )}
      </div>

      <dl className="bg-card flex flex-col divide-y px-5 sm:px-7">
        {lines.map((l) => (
          <div key={l.label} className="flex flex-1 items-center justify-between gap-4 py-4">
            <dt className="text-sm font-medium">
              {l.label}
              <span className="mt-1 block">
                <Change value={l.change} goodWhen={l.goodWhen} />
              </span>
            </dt>
            <dd className="figures text-xl font-bold tracking-tight">{money(l.value)}</dd>
          </div>
        ))}
        <div className="flex flex-1 items-center justify-between gap-4 py-4">
          <dt className="text-sm font-medium">
            Net cash flow
            <span className="text-muted-foreground mt-1 block text-xs font-medium">
              {totals.savingsRate === null ? 'No income in this period' : `${formatPercent(totals.savingsRate)} of income kept`}
            </span>
          </dt>
          <dd className={cn('figures text-xl font-bold tracking-tight', Number(totals.net) < 0 && 'text-destructive')}>{money(totals.net)}</dd>
        </div>
        <div className="flex flex-1 items-center justify-between gap-4 py-4">
          <dt className="text-sm font-medium">
            Total savings
            <span className="text-muted-foreground mt-1 block text-xs font-medium">Set aside in goals, on top of the balance</span>
          </dt>
          <dd className="figures text-xl font-bold tracking-tight">{money(data.totalSavings)}</dd>
        </div>
        <p className="text-muted-foreground py-3 text-xs">
          Changes compare with {date(previous.from)} to {date(previous.to)}.
        </p>
      </dl>
    </section>
  );
}
