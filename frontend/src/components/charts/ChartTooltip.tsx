import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
}

export function ChartTooltip({ title, rows, footer }: { title: string; rows: TooltipRow[]; footer?: ReactNode }) {
  return (
    <div className="bg-popover text-popover-foreground min-w-44 rounded-md border px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-1.5 font-semibold">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 py-0.5">
          {row.color && <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ backgroundColor: row.color }} />}
          <span className="text-muted-foreground">{row.label}</span>
          <span className="figures ml-auto pl-4 font-semibold">{row.value}</span>
        </p>
      ))}
      {footer}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 rounded-[3px]" style={{ backgroundColor: i.color }} />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Grows with its panel, so a chart beside a taller panel leaves no gap. The plot is taken out of the flow so that it can shrink again. */
export const ChartFrame = ({ height, className, children }: { height: number; className?: string; children: ReactNode }) => (
  <div aria-hidden className={cn('relative -ml-2 flex-1', className)} style={{ minHeight: height }}>
    <div className="absolute inset-0">{children}</div>
  </div>
);

/** The same numbers as text, for screen readers. */
export function ChartTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={String(row[0])}>
            {row.map((cell, i) => (
              <td key={i}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Shared by all charts, so their axes look the same. */
export const axis = { axisLine: false, tickLine: false, tick: { fill: 'var(--muted-foreground)', fontSize: 12 } } as const;
export const scale = (ticks: number[]) => ({ ticks, domain: [ticks[0]!, ticks.at(-1)!] as [number, number] });
export const motion = { isAnimationActive: !matchMedia('(prefers-reduced-motion: reduce)').matches, animationDuration: 500 } as const;
