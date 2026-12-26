import { Line, LineChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { useFormat } from '@/hooks/useAuth';
import type { Dashboard } from '@/lib/types';
import { ChartTooltip, motion } from './ChartTooltip';

type Point = { date: string; balance: number };

/** The line under the total balance, drawn on the navy field. */
export function BalanceChart({ points, height = 120 }: { points: Dashboard['balanceTrend']; height?: number }) {
  const { money, date } = useFormat();
  const data: Point[] = points.map((p) => ({ date: p.date, balance: Number(p.balance) }));
  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload: Point }[] }) => {
    const point = active && payload?.[0]?.payload;
    return point ? <ChartTooltip title={date(point.date)} rows={[{ label: 'Balance', value: money(point.balance) }]} /> : null;
  };
  const first = data[0];
  const last = data.at(-1);
  return (
    <figure>
      <div aria-hidden>
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
            {/* The scale follows the data, not zero: this line shows movement, and the figure above shows size. */}
            <YAxis hide domain={['dataMin', 'dataMax']} padding={{ top: 4, bottom: 8 }} />
            <Tooltip content={tip as never} cursor={{ stroke: 'var(--navy-muted)', strokeWidth: 1 }} />
            <Line
              dataKey="balance"
              type="stepAfter"
              stroke="var(--mint)"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: 'var(--mint)', stroke: 'var(--navy)', strokeWidth: 2 }}
              {...motion}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      {first && last && (
        <figcaption className="text-navy-muted mt-1 flex justify-between text-xs">
          <span>
            {date(first.date)}
            <span className="sr-only">: {money(first.balance)}</span>
          </span>
          <span>
            {date(last.date)}
            <span className="sr-only">: {money(last.balance)}</span>
          </span>
        </figcaption>
      )}
    </figure>
  );
}
