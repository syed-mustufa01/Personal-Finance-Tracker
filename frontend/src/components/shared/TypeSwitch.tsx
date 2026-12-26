import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import type { TransactionType } from '@/lib/types';

const OPTIONS = [
  { value: 'EXPENSE', label: 'Expense', icon: ArrowUpRight },
  { value: 'INCOME', label: 'Income', icon: ArrowDownLeft },
] as const;

export function TypeSwitch({ value, onChange }: { value: TransactionType; onChange: (value: TransactionType) => void }) {
  return (
    <RadioGroup.Root value={value} onValueChange={(v) => onChange(v as TransactionType)} aria-label="Type" className="bg-secondary grid grid-cols-2 rounded-lg p-1">
      {OPTIONS.map(({ value: type, label, icon: Icon }) => (
        <RadioGroup.Item
          key={type}
          value={type}
          className="text-muted-foreground data-[state=checked]:bg-card data-[state=checked]:text-foreground focus-visible:ring-ring/45 flex h-9 items-center justify-center gap-2 rounded-md text-sm font-semibold outline-none focus-visible:ring-[3px] data-[state=checked]:shadow-sm"
        >
          <Icon className="size-4" aria-hidden /> {label}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
