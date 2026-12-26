import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CURRENCIES } from '@/lib/money';
import type { Currency } from '@/lib/types';

interface CurrencySelectProps {
  value: Currency;
  onChange: (value: Currency) => void;
  id?: string;
  'aria-describedby'?: string;
}

export function CurrencySelect({ value, onChange, ...props }: CurrencySelectProps) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Currency)}>
      <SelectTrigger {...props}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(CURRENCIES).map(([code, name]) => (
          <SelectItem key={code} value={code}>
            <span className="figures w-9 font-semibold">{code}</span> {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
