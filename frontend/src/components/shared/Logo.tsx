import { cn } from '@/lib/utils';

export function Logo({ className, markOnly = false }: { className?: string; markOnly?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden={!markOnly} role={markOnly ? 'img' : undefined} aria-label={markOnly ? 'Mizan' : undefined}>
        <rect width="32" height="32" rx="8" fill="#5ee0ae" />
        <path d="M7.5 22V11.5L16 18l8.5-6.5V22" fill="none" stroke="#0b1f3a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {!markOnly && <span className="text-xl font-extrabold tracking-tight">Mizan</span>}
    </span>
  );
}
