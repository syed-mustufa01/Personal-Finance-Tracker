import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { ICONS } from '@/lib/icons';
import { SWATCHES } from '@/lib/labels';
import { cn } from '@/lib/utils';

interface PickerProps {
  value: string;
  onChange: (value: string) => void;
  id?: string;
}
const item = 'focus-visible:ring-ring/45 grid size-9 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-[3px]';

export function ColorPicker({ value, onChange, ...props }: PickerProps) {
  const custom = !SWATCHES.includes(value);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <RadioGroup.Root {...props} value={value} onValueChange={onChange} aria-label="Color" className="flex flex-wrap gap-1.5">
        {SWATCHES.map((color) => (
          <RadioGroup.Item key={color} value={color} aria-label={`Color ${color}`} className={cn(item, 'text-white')} style={{ backgroundColor: color }}>
            <RadioGroup.Indicator>
              <Check className="size-4" strokeWidth={3} />
            </RadioGroup.Indicator>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <label className={cn('text-muted-foreground flex h-9 cursor-pointer items-center gap-2 rounded-md border px-2 text-xs font-medium', custom && 'border-ring')}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="size-5 cursor-pointer appearance-none border-0 bg-transparent p-0" />
        Custom
      </label>
    </div>
  );
}

export function IconPicker({ value, onChange, ...props }: PickerProps) {
  return (
    <RadioGroup.Root {...props} value={value} onValueChange={onChange} aria-label="Icon" className="grid max-h-36 grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] gap-1 overflow-y-auto rounded-md border p-1.5">
      {Object.entries(ICONS).map(([name, Icon]) => (
        <RadioGroup.Item
          key={name}
          value={name}
          aria-label={name.replaceAll('-', ' ')}
          className={cn(item, 'text-muted-foreground hover:bg-accent data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground')}
        >
          <Icon className="size-4.5" />
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
