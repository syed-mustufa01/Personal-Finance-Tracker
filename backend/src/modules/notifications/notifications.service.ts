import type { z } from 'zod';
import type { NotificationType } from '../../generated/prisma/enums.js';
import { notFound } from '../../lib/errors.js';
import { type Db, type Prisma, prisma } from '../../lib/prisma.js';
import { pageMeta } from '../../lib/schemas.js';
import { getSettings } from '../settings/settings.service.js';
import type { listNotificationsQuery } from './notifications.schema.js';

interface Message {
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  dedupeKey: string;
}

const PREFERENCE = {
  BUDGET_WARNING: 'notifyBudgets',
  BUDGET_EXCEEDED: 'notifyBudgets',
  RECURRING_UPCOMING: 'notifyRecurring',
  GOAL_ACHIEVED: 'notifyGoals',
  MONTHLY_SUMMARY: 'notifyMonthlySummary',
} as const satisfies Record<NotificationType, string>;

/** Adds a notification unless the user turned that kind off or already has it. */
export async function notify(db: Db, userId: string, message: Message) {
  if (!(await getSettings(userId, db))[PREFERENCE[message.type]]) return;
  // Long names must not make the save that caused the message fail.
  const fit = (value: string, max: number) => (value.length > max ? `${value.slice(0, max - 1)}…` : value);
  await db.notification.createMany({
    data: [{ ...message, title: fit(message.title, 140), body: fit(message.body, 400), userId }],
    skipDuplicates: true,
  });
}

type Row = Prisma.NotificationGetPayload<object>;
const present = (n: Row) => ({ ...n, isRead: Boolean(n.readAt), createdAt: n.createdAt.toISOString() });

export async function listNotifications(userId: string, { page, pageSize, status }: z.output<typeof listNotificationsQuery>) {
  const where = { userId, ...(status !== 'all' && { readAt: status === 'unread' ? null : { not: null } }) };
  const [rows, total, unreadCount] = await prisma.$transaction([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return { data: rows.map(present), meta: pageMeta(page, pageSize, total), unreadCount };
}

export async function setRead(userId: string, id: string, isRead: boolean) {
  const { count } = await prisma.notification.updateMany({ where: { id, userId }, data: { readAt: isRead ? new Date() : null } });
  if (!count) throw notFound('The notification');
  return present(await prisma.notification.findUniqueOrThrow({ where: { id } }));
}

export async function markAllRead(userId: string) {
  await prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
}
