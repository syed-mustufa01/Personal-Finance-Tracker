import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { monthLabel, shiftMonth } from '@/lib/dates';

export function MonthStepper({ month, onChange, max }: { month: string; onChange: (month: string) => void; max?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Button variant="outline" size="icon" aria-label="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft />
      </Button>
      {/* The native picker sits invisibly over the readable label, so both a click and the keyboard open it. */}
      <div className="focus-within:border-ring focus-within:ring-ring/30 bg-card relative flex h-10 min-w-40 items-center justify-center rounded-md border px-3 text-sm font-semibold focus-within:ring-[3px]">
        <span aria-hidden>{monthLabel(month)}</span>
        <Input
          type="month"
          aria-label="Month"
          value={month}
          max={max}
          onClick={(e) => e.currentTarget.showPicker?.()}
          onChange={(e) => /^\d{4}-\d{2}$/.test(e.target.value) && onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </div>
      <Button variant="outline" size="icon" aria-label="Next month" disabled={Boolean(max && month >= max)} onClick={() => onChange(shiftMonth(month, 1))}>
        <ChevronRight />
      </Button>
    </div>
  );
}
