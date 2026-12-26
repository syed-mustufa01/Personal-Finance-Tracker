import { Router } from 'express';
import { route } from '../../lib/route.js';
import { rangeQuery } from '../../lib/schemas.js';
import { Dashboard } from './dashboard.schema.js';
import { buildDashboard } from './dashboard.service.js';

export const dashboardRouter = Router();

route(
  dashboardRouter,
  {
    method: 'get',
    path: '/dashboard',
    tag: 'Dashboard',
    summary: 'Everything on the overview page, for a date range',
    description: 'Balances, budget and goals show the present. The other figures cover the range.',
    query: rangeQuery,
    response: Dashboard,
  },
  ({ auth, query }) => buildDashboard(auth.userId, query.from, query.to),
);
