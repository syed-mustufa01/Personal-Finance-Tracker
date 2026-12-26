import { Bell, BellOff } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/shared/States';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { NotificationItem } from './NotificationItem';
import { useMarkAllRead, useNotifications } from './useNotifications';

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const { data } = useNotifications(1, 'all', 5);
  const markAll = useMarkAllRead();
  const unread = data?.unreadCount ?? 0;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell />
          {unread > 0 && (
            <span className="bg-destructive text-destructive-foreground figures absolute top-1 right-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[0.625rem] font-bold">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex h-13 items-center justify-between border-b px-5">
          <h2 className="font-bold">Notifications</h2>
          {unread > 0 && (
            <Button variant="link" size="sm" className="px-0" onClick={() => markAll.mutate(undefined)}>
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-96 divide-y overflow-y-auto">
          {data?.data.length ? (
            data.data.map((n) => <NotificationItem key={n.id} item={n} onOpen={() => setOpen(false)} />)
          ) : (
            <EmptyState icon={BellOff} title="Nothing new" className="py-8">
              Budget alerts and reminders will appear here.
            </EmptyState>
          )}
        </div>
        <div className="border-t p-2">
          <Button asChild variant="ghost" className="w-full" onClick={() => setOpen(false)}>
            <Link to="/notifications">See all notifications</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
