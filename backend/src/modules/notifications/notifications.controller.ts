import { Router } from 'express';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { listNotificationsQuery, Notification, NotificationPage, readBody } from './notifications.schema.js';
import { listNotifications, markAllRead, setRead } from './notifications.service.js';

export const notificationsRouter = Router();
const tag = 'Notifications';

route(
  notificationsRouter,
  { method: 'get', path: '/notifications', tag, summary: 'List notifications', query: listNotificationsQuery, response: NotificationPage },
  ({ auth, query }) => listNotifications(auth.userId, query),
);

route(notificationsRouter, { method: 'post', path: '/notifications/read-all', tag, summary: 'Mark everything as read' }, ({ auth }) =>
  markAllRead(auth.userId),
);

route(
  notificationsRouter,
  {
    method: 'patch',
    path: '/notifications/:id',
    tag,
    summary: 'Mark one as read or unread',
    params: idParams,
    body: readBody,
    response: Notification,
  },
  ({ auth, params, body }) => setRead(auth.userId, params.id, body.isRead),
);
