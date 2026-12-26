import { AccountSelect, CategorySelect, LabelSelect } from '@/components/shared/EntitySelects';
import { Field } from '@/components/shared/Field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFormat } from '@/hooks/useAuth';
import { PAYMENT_METHODS } from '@/lib/labels';
import { cleanAmount, currencySymbol } from '@/lib/money';
import type { TransactionFilters } from './filters';

interface FilterPanelProps {
  filters: TransactionFilters;
  update: (changes: Partial<TransactionFilters>) => void;
  onClear: () => void;
}

export function FilterPanel({ filters: f, update, onClear }: FilterPanelProps) {
  const { currency } = useFormat();
  const symbol = currencySymbol(currency);
  const amount = (key: 'minAmount' | 'maxAmount', label: string) => (
    <Field label={`${label} (${symbol})`}>
      <Input
        // Applied on leaving the field. The key resets it when filters are cleared.
        key={f[key]}
        defaultValue={f[key]}
        inputMode="decimal"
        onBlur={(e) => {
          const value = cleanAmount(e.target.value);
          if (value === f[key]) return;
          if (!value || /^\d{1,12}(\.\d{1,2})?$/.test(value)) update({ [key]: value });
          else e.target.value = f[key];
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </Field>
  );
  const datesWrong = Boolean(f.from && f.to && f.from > f.to);
  const amountsWrong = Boolean(f.minAmount && f.maxAmount && Number(f.minAmount) > Number(f.maxAmount));
  return (
    <div className="border-t px-5 py-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Field label="From">
          <Input type="date" value={f.from} max={f.to || undefined} onChange={(e) => update({ from: e.target.value })} />
        </Field>
        <Field label="To" error={datesWrong ? 'This is before the first date' : undefined}>
          <Input type="date" value={f.to} min={f.from || undefined} onChange={(e) => update({ to: e.target.value })} />
        </Field>
        <Field label="Category" className="col-span-2 sm:col-span-1">
          <CategorySelect type={f.type || undefined} value={f.categoryIds} onChange={(v) => update({ categoryIds: v })} anyLabel="All categories" />
        </Field>
        <Field label="Account" className="col-span-2 sm:col-span-1">
          <AccountSelect value={f.accountId} onChange={(v) => update({ accountId: v })} anyLabel="All accounts" />
        </Field>
        {amount('minAmount', 'Lowest amount')}
        <div>
          {amount('maxAmount', 'Highest amount')}
          {amountsWrong && <p className="text-destructive mt-2 text-xs font-medium">This is below the lowest amount</p>}
        </div>
        <Field label="Payment method" className="col-span-2 sm:col-span-1">
          <LabelSelect labels={PAYMENT_METHODS} value={f.paymentMethod} onChange={(v) => update({ paymentMethod: v })} anyLabel="All methods" />
        </Field>
        <div className="flex items-end max-sm:col-span-2">
          <Button variant="outline" className="w-full" onClick={onClear}>
            Clear filters
          </Button>
        </div>
      </div>
    </div>
  );
}
