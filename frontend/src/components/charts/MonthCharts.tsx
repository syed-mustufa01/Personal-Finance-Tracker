import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormat } from '@/hooks/useAuth';
import { monthLabel, shortMonth } from '@/lib/dates';
import { axisTicks, formatPercent } from '@/lib/money';
import type { MonthTotal } from '@/lib/types';
import { axis, ChartFrame, ChartTable, ChartTooltip, Legend, motion, scale } from './ChartTooltip';

const INCOME = 'var(--chart-income)';
const EXPENSE = 'var(--chart-expense)';

interface Row {
  month: string;
  income: number;
  expenses: number;
  net: number;
  rate: number | null;
}
const toRows = (months: MonthTotal[]): Row[] =>
  months.map((m) => ({ month: m.month, income: Number(m.income), expenses: Number(m.expenses), net: Number(m.net), rate: m.savingsRate }));

/** With more than a year on the axis, the month alone would repeat. */
const tick = (months: MonthTotal[]) => (month: string) => (months.length > 12 ? `${shortMonth(month)} ${month.slice(2, 4)}` : shortMonth(month));

type TipProps = { active?: boolean; payload?: readonly { payload: Row }[] };

export function IncomeExpenseChart({ months, height = 260 }: { months: MonthTotal[]; height?: number }) {
  const { money, compact } = useFormat();
  const rows = toRows(months);
  const tip = ({ active, payload }: TipProps) => {
    const row = active && payload?.[0]?.payload;
    if (!row) return null;
    return (
      <ChartTooltip
        title={monthLabel(row.month)}
        rows={[
          { label: 'Income', value: money(row.income), color: INCOME },
          { label: 'Expenses', value: money(row.expenses), color: EXPENSE },
          { label: 'Savings rate', value: formatPercent(row.rate) },
        ]}
      />
    );
  };
  return (
    <figure className="flex h-full flex-col">
      <Legend items={[{ label: 'Income', color: INCOME }, { label: 'Expenses', color: EXPENSE }]} />
      <ChartFrame height={height} className="mt-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} barGap={2} barCategoryGap="28%" margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="month" tickFormatter={tick(months)} {...axis} minTickGap={8} />
            <YAxis tickFormatter={compact} width={56} {...axis} {...scale(axisTicks(rows.flatMap((r) => [r.income, r.expenses])))} />
            <Tooltip content={tip as never} cursor={{ fill: 'var(--accent)', opacity: 0.6 }} />
            <Bar dataKey="income" fill={INCOME} maxBarSize={24} radius={[4, 4, 0, 0]} {...motion} />
            <Bar dataKey="expenses" fill={EXPENSE} maxBarSize={24} radius={[4, 4, 0, 0]} {...motion} />
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
      <ChartTable caption="Income and expenses by month" head={['Month', 'Income', 'Expenses']} rows={months.map((m) => [monthLabel(m.month), money(m.income), money(m.expenses)])} />
    </figure>
  );
}

/** Net per month around a zero line: above it money was left, below it savings were used. */
export function CashFlowChart({ months, height = 260 }: { months: MonthTotal[]; height?: number }) {
  const { money, compact } = useFormat();
  const rows = toRows(months);
  const tip = ({ active, payload }: TipProps) => {
    const row = active && payload?.[0]?.payload;
    return row ? <ChartTooltip title={monthLabel(row.month)} rows={[{ label: row.net < 0 ? 'Shortfall' : 'Left over', value: money(row.net) }]} /> : null;
  };
  return (
    <figure className="flex h-full flex-col">
      <ChartFrame height={height}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="month" tickFormatter={tick(months)} {...axis} minTickGap={8} />
            <YAxis tickFormatter={compact} width={56} {...axis} {...scale(axisTicks(rows.map((r) => r.net)))} />
            <Tooltip content={tip as never} cursor={{ fill: 'var(--accent)', opacity: 0.6 }} />
            <ReferenceLine y={0} stroke="var(--input)" />
            <Bar dataKey="net" maxBarSize={24} radius={[4, 4, 0, 0]} {...motion}>
              {rows.map((r) => (
                <Cell key={r.month} fill={r.net < 0 ? 'var(--meter-over)' : INCOME} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFrame>
      <ChartTable caption="Net cash flow by month" head={['Month', 'Net']} rows={months.map((m) => [monthLabel(m.month), money(m.net)])} />
    </figure>
  );
}
