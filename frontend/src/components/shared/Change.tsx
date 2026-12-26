import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatPercent } from '@/lib/money';
import { cn } from '@/lib/utils';

/** A change against an earlier period. For spending, less is good. */
export function Change({ value, goodWhen = 'up', className }: { value: number | null; goodWhen?: 'up' | 'down'; className?: string }) {
  if (value === null) return <span className={cn('text-muted-foreground text-xs font-medium', className)}>No earlier data</span>;
  const Icon = value === 0 ? Minus : value > 0 ? ArrowUpRight : ArrowDownRight;
  const good = value === 0 ? null : value > 0 === (goodWhen === 'up');
  return (
    <span className={cn('figures inline-flex items-center gap-0.5 text-xs font-semibold', good === null ? 'text-muted-foreground' : good ? 'text-positive' : 'text-destructive', className)}>
      <Icon className="size-3.5" aria-hidden />
      <span className="sr-only">{value > 0 ? 'Up' : value < 0 ? 'Down' : 'No change'} </span>
      {formatPercent(Math.abs(value))}
    </span>
  );
}
