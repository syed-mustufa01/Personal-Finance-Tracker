import { CircleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { messageOf } from '@/lib/forms';
import { cn } from '@/lib/utils';

export function EmptyState({ icon: Icon, title, children, action, className }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-1 px-6 py-12 text-center', className)}>
      <Icon className="text-muted-foreground mb-2 size-8" strokeWidth={1.5} aria-hidden />
      <p className="font-semibold">{title}</p>
      {children && <p className="text-muted-foreground max-w-sm text-sm">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <div role="alert" className="bg-card rounded-lg border">
      <EmptyState icon={CircleAlert} title="This could not be loaded" action={<Button variant="outline" onClick={onRetry}>Try again</Button>}>
        {messageOf(error)}
      </EmptyState>
    </div>
  );
}
