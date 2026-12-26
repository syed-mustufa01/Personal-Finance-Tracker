import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFormat } from '@/hooks/useAuth';
import { monthLabel, shortMonth } from '@/lib/dates';
import { axisTicks } from '@/lib/money';
import type { MonthTotal } from '@/lib/types';
import { axis, ChartTable, ChartTooltip, motion, scale } from './ChartTooltip';

type Point = { month: string; value: number };
const MEASURES = {
  income: { label: 'Income', color: 'var(--chart-income)' },
  expenses: { label: 'Expenses', color: 'var(--chart-expense)' },
} as const;

export function TrendChart({ months, measure, height = 200 }: { months: MonthTotal[]; measure: keyof typeof MEASURES; height?: number }) {
  const { money, compact } = useFormat();
  const { label, color } = MEASURES[measure];
  const data: Point[] = months.map((m) => ({ month: m.month, value: Number(m[measure]) }));
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload: Point }[] }) => {
    const point = active && payload?.[0]?.payload;
    return point ? <ChartTooltip title={monthLabel(point.month)} rows={[{ label, value: money(point.value), color }]} /> : null;
  };
  return (
    <figure>
      <div aria-hidden className="-ml-2">
        <ResponsiveContainer width="100%" height={height}>
          <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="month" tickFormatter={shortMonth} {...axis} minTickGap={12} />
            <YAxis tickFormatter={compact} width={52} {...axis} {...scale(axisTicks(data.map((d) => d.value)))} />
            <Tooltip content={tip as never} cursor={{ stroke: 'var(--input)' }} />
            <Area
              dataKey="value"
              type="linear"
              stroke={color}
              strokeWidth={2}
              fill={color}
              fillOpacity={0.1}
              dot={false}
              activeDot={{ r: 4, fill: color, stroke: 'var(--card)', strokeWidth: 2 }}
              {...motion}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ChartTable caption={`${label} by month`} head={['Month', label]} rows={months.map((m) => [monthLabel(m.month), money(m[measure])])} />
    </figure>
  );
}
