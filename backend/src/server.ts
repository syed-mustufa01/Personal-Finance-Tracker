import { createApp } from './app.js';
import { env } from './config/env.js';
import { startScheduler } from './jobs/scheduler.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/prisma.js';

const server = createApp().listen(env.PORT, () => logger.info(`Mizan API is listening on http://localhost:${env.PORT} (docs at /api/docs)`));
const stopScheduler = startScheduler();

/** Lets open requests finish before the process ends. */
function shutDown() {
  stopScheduler();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', shutDown);
process.on('SIGINT', shutDown);
