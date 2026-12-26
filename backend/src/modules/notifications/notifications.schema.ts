import { z } from 'zod';
import { NotificationType } from '../../generated/prisma/enums.js';
import { Id, PageMeta, pageQuery, Timestamp } from '../../lib/schemas.js';

export const Notification = z.object({
  id: Id,
  type: z.enum(NotificationType),
  title: z.string(),
  body: z.string(),
  link: z.string().nullable(),
  isRead: z.boolean(),
  createdAt: Timestamp,
});
export const listNotificationsQuery = z.object({ ...pageQuery, status: z.enum(['all', 'unread', 'read']).default('all') });
export const NotificationPage = z.object({ data: z.array(Notification), meta: PageMeta, unreadCount: z.number() });
export const readBody = z.object({ isRead: z.boolean() });
