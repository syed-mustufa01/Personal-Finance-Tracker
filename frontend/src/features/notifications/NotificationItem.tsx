import { CalendarClock, ChartNoAxesCombined, type LucideIcon, OctagonAlert, PartyPopper, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { timeAgo } from '@/lib/dates';
import type { Notification } from '@/lib/types';
import { cn } from '@/lib/utils';
import { useSetRead } from './useNotifications';

const KINDS: Record<Notification['type'], { icon: LucideIcon; tone: string }> = {
  BUDGET_WARNING: { icon: TriangleAlert, tone: 'text-warning bg-warning/12' },
  BUDGET_EXCEEDED: { icon: OctagonAlert, tone: 'text-destructive bg-destructive/12' },
  RECURRING_UPCOMING: { icon: CalendarClock, tone: 'bg-(--chart-expense)/12 text-(--chart-expense)' },
  GOAL_ACHIEVED: { icon: PartyPopper, tone: 'text-positive bg-positive/12' },
  MONTHLY_SUMMARY: { icon: ChartNoAxesCombined, tone: 'bg-secondary text-foreground' },
};

export function NotificationItem({ item, onOpen, showToggle = false }: { item: Notification; onOpen?: () => void; showToggle?: boolean }) {
  const setRead = useSetRead();
  const { icon: Icon, tone } = KINDS[item.type];
  const open = () => {
    if (!item.isRead) setRead.mutate({ id: item.id, isRead: true });
    onOpen?.();
  };
  return (
    <div className="hover:bg-accent/60 relative flex flex-wrap gap-x-3 px-5 sm:flex-nowrap py-3.5 transition-colors">
      <span className={cn('grid size-9 shrink-0 place-items-center rounded-md', tone)}>
        <Icon className="size-4.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 max-sm:basis-3/4">
        <Link to={item.link ?? '/notifications'} onClick={open} className={cn('text-sm outline-none after:absolute after:inset-0 focus-visible:underline', item.isRead ? 'font-medium' : 'font-bold')}>
          {!item.isRead && <span className="sr-only">Unread: </span>}
          {item.title}
        </Link>
        <p className="text-muted-foreground mt-0.5 text-sm">{item.body}</p>
        <p className="text-muted-foreground mt-1 text-xs">{timeAgo(item.createdAt)}</p>
      </div>
      {showToggle ? (
        <button
          type="button"
          onClick={() => setRead.mutate({ id: item.id, isRead: !item.isRead })}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/45 relative z-10 h-9 shrink-0 self-center rounded-md px-2 max-sm:ml-10 text-xs font-semibold outline-none hover:underline focus-visible:ring-[3px]"
        >
          Mark {item.isRead ? 'unread' : 'read'}
        </button>
      ) : (
        !item.isRead && <span aria-hidden className="bg-primary mt-2 size-2 shrink-0 rounded-full" />
      )}
    </div>
  );
}
