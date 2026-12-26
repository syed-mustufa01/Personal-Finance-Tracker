import { useQueryClient } from '@tanstack/react-query';
import { Monitor, Moon, Sun } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { CurrencySelect } from '@/components/shared/CurrencySelect';
import { LabelSelect } from '@/components/shared/EntitySelects';
import { Field } from '@/components/shared/Field';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ME, useFormat, useUser } from '@/hooks/useAuth';
import { useSave } from '@/hooks/useSave';
import { useTheme } from '@/hooks/useTheme';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/dates';
import { DATE_FORMATS } from '@/lib/labels';
import type { DateFormat, Settings, Theme, User } from '@/lib/types';

/** Each preference saves on its own, as soon as it changes. */
function usePreference() {
  const client = useQueryClient();
  return useSave((changes: Partial<Settings>) => api.patch<Settings>('/settings', changes), {
    success: 'Saved',
    onSuccess: (settings) => client.setQueryData<User | null>(ME, (user) => user && { ...user, settings }),
  });
}

const THEMES = [
  { value: 'LIGHT', label: 'Light', icon: Sun },
  { value: 'DARK', label: 'Dark', icon: Moon },
  { value: 'SYSTEM', label: 'Like my device', icon: Monitor },
] as const;

function timezones(current: string) {
  const zones = Intl.supportedValuesOf('timeZone');
  return Object.fromEntries([...new Set(['UTC', current, ...zones])].sort().map((zone) => [zone, zone.replaceAll('_', ' ')]));
}

export function DisplayPreferences() {
  const { settings } = useUser();
  const { today } = useFormat();
  const { theme, setTheme } = useTheme();
  const save = usePreference();
  const dateLabels = Object.fromEntries(DATE_FORMATS.map((f) => [f, formatDate(today, f)])) as Record<DateFormat, string>;
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Currency" hint="Changes the symbol only. Amounts are not converted.">
          <CurrencySelect value={settings.currency} onChange={(currency) => save.mutate({ currency })} />
        </Field>
        <Field label="Date format">
          <LabelSelect labels={dateLabels} value={settings.dateFormat} onChange={(dateFormat) => save.mutate({ dateFormat })} />
        </Field>
        <Field label="Time zone" hint="Decides when a new day and month begin">
          <LabelSelect labels={timezones(settings.timezone)} value={settings.timezone} onChange={(timezone) => save.mutate({ timezone })} />
        </Field>
      </div>
      <div>
        <Label id="theme-label">Theme</Label>
        <RadioGroup.Root
          value={theme}
          aria-labelledby="theme-label"
          className="mt-2 grid gap-2 sm:grid-cols-3"
          onValueChange={(value) => {
            setTheme(value as Theme);
            save.mutate({ theme: value as Theme });
          }}
        >
          {THEMES.map(({ value, label, icon: Icon }) => (
            <RadioGroup.Item
              key={value}
              value={value}
              className="data-[state=checked]:border-primary data-[state=checked]:bg-primary/8 hover:bg-accent focus-visible:ring-ring/45 flex h-12 items-center gap-3 rounded-md border px-4 text-sm font-semibold outline-none focus-visible:ring-[3px]"
            >
              <Icon className="size-4" aria-hidden /> {label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </div>
  );
}

const NOTICES = [
  { key: 'notifyBudgets', label: 'Budget alerts', description: 'At 80% of a limit, and when you go over it' },
  { key: 'notifyRecurring', label: 'Upcoming payments', description: 'Before a recurring expense is due' },
  { key: 'notifyGoals', label: 'Savings goals', description: 'When you reach a target' },
  { key: 'notifyMonthlySummary', label: 'Monthly summary', description: 'After each month, with its totals' },
] as const;
const DAYS = Object.fromEntries([1, 2, 3, 5, 7, 14].map((n) => [n, n === 1 ? '1 day before' : `${n} days before`]));

export function NotificationPreferences() {
  const { settings } = useUser();
  const save = usePreference();
  return (
    <ul className="divide-y">
      {NOTICES.map(({ key, label, description }) => (
        <li key={key} className="py-3.5 first:pt-0 last:pb-0">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Label htmlFor={key} className="font-semibold">
                {label}
              </Label>
              <p id={`${key}-note`} className="text-muted-foreground mt-1.5 text-sm">
                {description}
              </p>
            </div>
            <Switch id={key} aria-describedby={`${key}-note`} checked={settings[key]} onCheckedChange={(checked) => save.mutate({ [key]: checked })} />
          </div>
          {key === 'notifyRecurring' && settings.notifyRecurring && (
            <LabelSelect
              labels={DAYS}
              value={String(settings.reminderDays)}
              onChange={(days) => save.mutate({ reminderDays: Number(days) })}
              size="sm"
              className="mt-3 w-44"
              aria-label="When to remind"
            />
          )}
        </li>
      ))}
    </ul>
  );
}
