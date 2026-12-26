import { useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';
import { ColorDot } from '@/components/shared/CategoryIcon';
import { useFormat } from '@/hooks/useAuth';
import { categoryFill } from '@/lib/color';
import { formatPercent } from '@/lib/money';
import type { CategoryTotal, Money } from '@/lib/types';
import { cn } from '@/lib/utils';
import { motion } from './ChartTooltip';

const SHOWN = 6;
interface Slice {
  id: string;
  name: string;
  color: string;
  amount: number;
  share: number;
}

/** Small categories are folded together: a ring with a dozen slivers cannot be read. */
export function toSlices(categories: CategoryTotal[]): Slice[] {
  const slices = categories.map((c) => ({ id: c.id, name: c.name, color: c.color, amount: Number(c.amount), share: c.share }));
  if (slices.length <= SHOWN + 1) return slices;
  const rest = slices.slice(SHOWN);
  const add = (key: 'amount' | 'share') => rest.reduce((sum, s) => sum + s[key], 0);
  return [...slices.slice(0, SHOWN), { id: 'rest', name: `${rest.length} more`, color: '#94a3b8', amount: add('amount'), share: add('share') }];
}

export function CategoryDonut({ categories, total }: { categories: CategoryTotal[]; total: Money }) {
  const { money, compact } = useFormat();
  const [active, setActive] = useState<string | null>(null);
  const slices = toSlices(categories);
  const focus = slices.find((s) => s.id === active);
  return (
    <div className="grid items-center gap-5 sm:grid-cols-[11rem_minmax(0,1fr)] xl:grid-cols-1 2xl:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="relative mx-auto size-44" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="name"
              innerRadius="70%"
              outerRadius="100%"
              startAngle={90}
              endAngle={-270}
              stroke="var(--card)"
              strokeWidth={2}
              onMouseEnter={(_, i) => setActive(slices[i]?.id ?? null)}
              onMouseLeave={() => setActive(null)}
              {...motion}
            >
              {slices.map((s) => (
                <Cell key={s.id} fill={categoryFill(s.color)} fillOpacity={active && active !== s.id ? 0.35 : 1} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-content-center px-8 text-center">
          <span className="figures text-xl font-extrabold tracking-tight">{compact(focus?.amount ?? Number(total))}</span>
          <span className="text-muted-foreground truncate text-xs">{focus?.name ?? 'spent'}</span>
        </div>
      </div>
      <ul className="grid gap-0.5 text-sm">
        {slices.map((s) => (
          <li
            key={s.id}
            onMouseEnter={() => setActive(s.id)}
            onMouseLeave={() => setActive(null)}
            className={cn('-mx-2 flex items-center gap-2.5 rounded-sm px-2 py-1 transition-colors', active === s.id && 'bg-accent')}
          >
            <ColorDot color={s.color} />
            <span className="truncate">{s.name}</span>
            <span className="text-muted-foreground figures ml-auto text-xs">{formatPercent(s.share, 0)}</span>
            <span className="figures min-w-20 text-right font-semibold">{money(s.amount)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
