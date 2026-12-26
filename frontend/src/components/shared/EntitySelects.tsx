import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAccounts, useCategories } from '@/hooks/useData';
import { ACCOUNT_ICONS, iconFor } from '@/lib/icons';
import type { TransactionType } from '@/lib/types';

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  /** Adds a first choice with an empty value, such as "All accounts". */
  anyLabel?: string;
  placeholder?: string;
  size?: 'sm' | 'default';
  id?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/** Radix does not allow an empty item value, so "any" stands in for it. */
const ANY = 'any';
const useAny = ({ value, onChange, anyLabel }: SelectProps) => ({
  value: value || (anyLabel ? ANY : ''),
  onValueChange: (v: string) => v && onChange(v === ANY ? '' : v),
});

export function AccountSelect(props: SelectProps) {
  const { data: accounts = [] } = useAccounts();
  const { onChange: _c, value, anyLabel, placeholder = 'Choose an account', ...trigger } = props;
  // An archived account shows only where an entry already uses it.
  const options = accounts.filter((a) => !a.isArchived || a.id === value || anyLabel === 'All accounts');
  return (
    <Select {...useAny(props)}>
      <SelectTrigger {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {anyLabel && <SelectItem value={ANY}>{anyLabel}</SelectItem>}
        {options.map((a) => {
          const Icon = ACCOUNT_ICONS[a.type];
          return (
            <SelectItem key={a.id} value={a.id}>
              <Icon className="text-muted-foreground size-4" aria-hidden /> {a.name}
            </SelectItem>
          );
        })}
      </SelectContent>
    </Select>
  );
}

export function CategorySelect({ type, ...props }: SelectProps & { type?: TransactionType }) {
  const { data: categories = [] } = useCategories();
  const { onChange: _c, value: _v, anyLabel, placeholder = 'Choose a category', ...trigger } = props;
  return (
    <Select {...useAny(props)}>
      <SelectTrigger {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {anyLabel && <SelectItem value={ANY}>{anyLabel}</SelectItem>}
        {categories
          .filter((c) => !type || c.type === type)
          .map((c) => {
            const Icon = iconFor(c.icon);
            return (
              <SelectItem key={c.id} value={c.id}>
                <Icon className="size-4" style={{ color: `color-mix(in oklab, ${c.color} 78%, var(--foreground))` }} aria-hidden /> {c.name}
              </SelectItem>
            );
          })}
      </SelectContent>
    </Select>
  );
}

/** A select over a fixed list of labels, such as payment methods. */
export function LabelSelect<T extends string>({ labels, ...props }: Omit<SelectProps, 'onChange' | 'value'> & { labels: Record<T, string>; value: T | ''; onChange: (value: T) => void }) {
  const { onChange: _c, value: _v, anyLabel, placeholder, ...trigger } = props;
  return (
    <Select {...useAny(props as unknown as SelectProps)}>
      <SelectTrigger {...trigger}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {anyLabel && <SelectItem value={ANY}>{anyLabel}</SelectItem>}
        {Object.entries<string>(labels).map(([key, label]) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
