import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface PanelProps {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  /** Off for tables and lists whose rows should reach the edges. */
  padded?: boolean;
}

export function Panel({ title, description, action, children, className, padded = true }: PanelProps) {
  return (
    <section className={cn('bg-card flex min-w-0 flex-col rounded-lg border', className)}>
      {(title || action) && (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && <h2 className="text-base font-bold">{title}</h2>}
            {description && <p className="text-muted-foreground mt-0.5 text-sm">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={cn('min-w-0 flex-1', padded && 'px-5 pb-5', padded && !title && !action && 'pt-5')}>{children}</div>
    </section>
  );
}
