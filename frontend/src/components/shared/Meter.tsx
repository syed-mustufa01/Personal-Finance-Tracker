import type { BudgetStatus } from '@/lib/types';
import { cn } from '@/lib/utils';

const TONES: Record<BudgetStatus, string> = { ON_TRACK: 'bg-meter-ok', WARNING: 'bg-meter-warning', EXCEEDED: 'bg-meter-over' };
const TRACKS: Record<BudgetStatus, string> = { ON_TRACK: 'bg-meter-ok/18', WARNING: 'bg-meter-warning/20', EXCEEDED: 'bg-meter-over/20' };

export function Meter({ percent, label, status = 'ON_TRACK', className }: { percent: number; label: string; status?: BudgetStatus; className?: string }) {
  const width = Math.min(100, Math.max(0, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
      aria-valuetext={`${percent}%`}
      className={cn('h-2 overflow-hidden rounded-full', TRACKS[status], className)}
    >
      <div className={cn('h-full rounded-full transition-[width] duration-500', TONES[status])} style={{ width: `${width}%` }} />
    </div>
  );
}
