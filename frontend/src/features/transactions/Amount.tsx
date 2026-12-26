import { useFormat } from '@/hooks/useAuth';
import type { Money, TransactionType } from '@/lib/types';
import { cn } from '@/lib/utils';

/** The sign says the direction; the color only repeats it. */
export function Amount({ value, type, className }: { value: Money; type: TransactionType; className?: string }) {
  const { money } = useFormat();
  return (
    <span className={cn('figures font-semibold whitespace-nowrap', type === 'INCOME' && 'text-positive', className)}>
      {type === 'INCOME' ? '+' : '−'}
      {money(value)}
    </span>
  );
}
