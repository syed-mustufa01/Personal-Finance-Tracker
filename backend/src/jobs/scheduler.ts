import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';
import { runUserJobs } from './userJobs.js';

const HOUR = 3_600_000;
const BATCH = 200;

async function removeExpired() {
  const now = new Date();
  await prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: new Date(now.getTime() - 7 * 24 * HOUR) } }] } });
  await prisma.passwordResetToken.deleteMany({ where: { expiresAt: { lt: now } } });
}

export async function runAllJobs() {
  let after: string | undefined;
  for (;;) {
    const users = await prisma.user.findMany({
      select: { id: true },
      orderBy: { id: 'asc' },
      take: BATCH,
      ...(after && { cursor: { id: after }, skip: 1 }),
    });
    for (const { id } of users) {
      // One user's problem must not stop everyone else's payments.
      await runUserJobs(id).catch((err) => logger.error({ err, userId: id }, 'Scheduled work failed for a user'));
    }
    if (users.length < BATCH) break;
    after = users.at(-1)!.id;
  }
  await removeExpired();
}

/** Hourly, because midnight comes at a different hour in each time zone. Returns a function that stops it. */
export function startScheduler() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    await runAllJobs()
      .catch((err) => logger.error({ err }, 'Scheduled work failed'))
      .finally(() => (running = false));
  };
  void run();
  const timer = setInterval(run, HOUR);
  return () => clearInterval(timer);
}
