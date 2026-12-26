import { existsSync } from 'node:fs';
import path from 'node:path';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type RequestHandler, Router } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { allowedOrigins, env, isHttps } from './config/env.js';
import { buildOpenApi } from './docs/openapi.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/errors.js';
import { createLimiters, type Limiters } from './middleware/rateLimit.js';
import { accountsRouter } from './modules/accounts/accounts.controller.js';
import { createAuthRouter } from './modules/auth/auth.controller.js';
import { budgetsRouter } from './modules/budgets/budgets.controller.js';
import { categoriesRouter } from './modules/categories/categories.controller.js';
import { dashboardRouter } from './modules/dashboard/dashboard.controller.js';
import { goalsRouter } from './modules/goals/goals.controller.js';
import { notificationsRouter } from './modules/notifications/notifications.controller.js';
import { recurringRouter } from './modules/recurring/recurring.controller.js';
import { reportsRouter } from './modules/reports/reports.controller.js';
import { settingsRouter } from './modules/settings/settings.controller.js';
import { transactionsRouter } from './modules/transactions/transactions.controller.js';
import { transfersRouter } from './modules/transfers/transfers.controller.js';
import { createUsersRouter } from './modules/users/users.controller.js';

const noLimit: RequestHandler = (_req, _res, next) => next();
const unlimited = (): Limiters =>
  Object.fromEntries(Object.keys(createLimiters()).map((name) => [name, noLimit])) as unknown as Limiters;

function createApi(limiters: Limiters) {
  const api = Router();
  api.use(limiters.api, csrfProtection);
  // Answers hold private figures. No shared cache may keep them.
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(
    createAuthRouter(limiters),
    createUsersRouter(limiters),
    settingsRouter,
    dashboardRouter,
    transactionsRouter,
    recurringRouter,
    categoriesRouter,
    budgetsRouter,
    goalsRouter,
    accountsRouter,
    transfersRouter,
    reportsRouter,
    notificationsRouter,
  );
  return api;
}

/** Serves a built frontend, for running everything as one process. */
function serveFrontend(app: express.Express, directory: string) {
  const root = path.resolve(directory);
  if (!existsSync(path.join(root, 'index.html'))) {
    logger.warn(`SERVE_FRONTEND_DIR is ${root}, but there is no index.html in it. Build the frontend first.`);
    return;
  }
  app.use('/assets', express.static(path.join(root, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  app.use(express.static(root));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(root, 'index.html')));
}

export function createApp({ rateLimits = true } = {}) {
  const app = express();
  app.set('trust proxy', env.TRUST_PROXY);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'default-src': ["'self'"],
          'img-src': ["'self'", 'data:', 'blob:'],
          // Swagger UI, the charts and the animations set inline styles. Scripts get no such exception.
          'style-src': ["'self'", "'unsafe-inline'"],
          'script-src': ["'self'"],
          'upgrade-insecure-requests': isHttps ? [] : null,
        },
      },
      strictTransportSecurity: isHttps,
    }),
  );
  app.use(cors({ origin: allowedOrigins, credentials: true, exposedHeaders: ['Content-Disposition'] }));
  app.use(compression());
  if (env.NODE_ENV !== 'test') app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.get('/api/health', async (_req, res) => {
    const database = await prisma.$queryRaw`SELECT 1`.then(() => true, () => false);
    res.status(database ? 200 : 503).json({ status: database ? 'ok' : 'database unavailable' });
  });

  app.use('/api/v1', createApi(rateLimits ? createLimiters() : unlimited()));

  const openapi = buildOpenApi();
  app.get('/api/openapi.json', (_req, res) => res.json(openapi));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(openapi, {
      customSiteTitle: 'Mizan API',
      customCss: '.swagger-ui .topbar { display: none }',
      swaggerOptions: {
        // Sent to the page as source text, so it must not use anything from this file.
        requestInterceptor: (req: { headers: Record<string, string> }) => {
          req.headers['X-Requested-With'] = 'mizan';
          return req;
        },
      },
    }),
  );
  app.use('/api', notFoundHandler);

  if (env.SERVE_FRONTEND_DIR) serveFrontend(app, env.SERVE_FRONTEND_DIR);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
