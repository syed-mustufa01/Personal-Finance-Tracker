import { Router } from 'express';
import { route } from '../../lib/route.js';
import { getProfile } from '../users/users.service.js';
import { reportToCsv } from './reportCsv.js';
import { reportToPdf } from './reportPdf.js';
import { annualQuery, customQuery, exportQuery, monthlyQuery, Report } from './reports.schema.js';
import { annualReport, buildReport, monthlyReport } from './reports.service.js';

export const reportsRouter = Router();
const tag = 'Reports';

route(
  reportsRouter,
  { method: 'get', path: '/reports/monthly', tag, summary: 'Report for one month', query: monthlyQuery, response: Report },
  ({ auth, query }) => monthlyReport(auth.userId, query.month),
);

route(
  reportsRouter,
  { method: 'get', path: '/reports/annual', tag, summary: 'Report for one year', query: annualQuery, response: Report },
  ({ auth, query }) => annualReport(auth.userId, query.year),
);

route(
  reportsRouter,
  { method: 'get', path: '/reports/custom', tag, summary: 'Report for any range up to five years', query: customQuery, response: Report },
  ({ auth, query }) => buildReport(auth.userId, query.from, query.to),
);

route(
  reportsRouter,
  {
    method: 'get',
    path: '/reports/export',
    tag,
    summary: 'Download a report as PDF or CSV',
    query: exportQuery,
    produces: ['application/pdf', 'text/csv'],
  },
  async ({ auth, query, res }) => {
    const report = await buildReport(auth.userId, query.from, query.to);
    res.attachment(`mizan-report-${query.from}-to-${query.to}.${query.format}`);
    if (query.format === 'csv') res.type('text/csv').send(reportToCsv(report));
    else res.type('application/pdf').send(await reportToPdf(report, (await getProfile(auth.userId)).name));
  },
);
