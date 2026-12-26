import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAccounts } from '@/hooks/useData';
import { ErrorState } from './States';

/** Forms start with an account already chosen, so they wait until the accounts are here. */
export function AccountsReady({ children }: { children: ReactNode }) {
  const { data, error, refetch } = useAccounts();
  if (data) return children;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  return (
    <div className="grid gap-4" role="status" aria-label="Loading">
      <Skeleton className="h-10" />
      <Skeleton className="h-40" />
    </div>
  );
}
