import { BellOff, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { RowsSkeleton } from '@/components/layout/PageSkeleton';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { EmptyState, ErrorState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { NotificationItem } from './NotificationItem';
import { type ReadFilter, useMarkAllRead, useNotifications } from './useNotifications';

export default function NotificationsPage() {
  const [filter, setFilter] = useState<ReadFilter>('all');
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useNotifications(page, filter);
  const markAll = useMarkAllRead();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <PageHeader title="Notifications" description={data && (data.unreadCount ? `${data.unreadCount} unread` : 'You are up to date.')}>
        <Button variant="outline" disabled={!data?.unreadCount} loading={markAll.isPending} onClick={() => markAll.mutate(undefined)}>
          <CheckCheck /> Mark all read
        </Button>
      </PageHeader>
      <Tabs
        value={filter}
        onValueChange={(v) => {
          setFilter(v as ReadFilter);
          setPage(1);
        }}
      >
        <TabsList aria-label="Show">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread</TabsTrigger>
          <TabsTrigger value="read">Read</TabsTrigger>
        </TabsList>
      </Tabs>
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <section aria-label="Notifications" className="bg-card overflow-hidden rounded-lg border">
          {!data ? (
            <RowsSkeleton />
          ) : data.data.length ? (
            <>
              <div className="divide-y">
                {data.data.map((n) => (
                  <NotificationItem key={n.id} item={n} showToggle />
                ))}
              </div>
              {data.meta.totalPages > 1 && <Pagination meta={data.meta} onPage={setPage} noun="notifications" />}
            </>
          ) : (
            <EmptyState icon={BellOff} title={filter === 'unread' ? 'Nothing unread' : 'No notifications'}>
              Budget alerts, upcoming payments, reached goals and monthly summaries arrive here.
            </EmptyState>
          )}
        </section>
      )}
      <p className="text-muted-foreground text-sm">
        Choose what you hear about in{' '}
        <Link to="/settings#notifications" className="text-primary font-semibold hover:underline">
          Settings
        </Link>
        .
      </p>
    </div>
  );
}
