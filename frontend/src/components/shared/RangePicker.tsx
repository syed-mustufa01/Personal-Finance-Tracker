import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useFormat } from '@/hooks/useAuth';
import { presetRange, type Range, RANGE_LABELS, type RangePreset } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { Field } from './Field';

export type RangeChoice = { preset: RangePreset } | ({ preset: 'custom' } & Range);

export const resolveRange = (choice: RangeChoice, today: string): Range =>
  choice.preset === 'custom' ? { from: choice.from, to: choice.to } : presetRange(choice.preset, today);

export function RangePicker({ value, onChange }: { value: RangeChoice; onChange: (value: RangeChoice) => void }) {
  const { today, date } = useFormat();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(resolveRange(value, today));
  const current = resolveRange(value, today);
  const choose = (choice: RangeChoice) => {
    onChange(choice);
    setOpen(false);
  };
  const invalid = !custom.from || !custom.to || custom.from > custom.to;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) setCustom(current);
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline">
          <CalendarDays /> {value.preset === 'custom' ? `${date(current.from)} to ${date(current.to)}` : RANGE_LABELS[value.preset]}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="grid w-72 gap-4">
        <div className="grid gap-0.5">
          {(Object.keys(RANGE_LABELS) as RangePreset[]).map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={value.preset === preset}
              onClick={() => choose({ preset })}
              className={cn('hover:bg-accent focus-visible:ring-ring/45 h-9 rounded-md px-3 text-left text-sm font-medium outline-none focus-visible:ring-[3px]', value.preset === preset && 'bg-accent font-bold')}
            >
              {RANGE_LABELS[preset]}
            </button>
          ))}
        </div>
        <div className="grid gap-3 border-t pt-4">
          <Field label="From">
            <Input type="date" value={custom.from} max={today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
          </Field>
          <Field label="To" error={custom.from && custom.to && invalid ? 'This is before the first date' : undefined}>
            <Input type="date" value={custom.to} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
          </Field>
          <Button disabled={invalid} onClick={() => choose({ preset: 'custom', ...custom })}>
            Show these dates
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
