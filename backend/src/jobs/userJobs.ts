import { addDays, addMonths, fromDb, type IsoDate, monthKey, monthName, monthStart, monthEnd, toDb } from '../lib/dates.js';
import { formatMoney } from '../lib/money.js';
import { inTransaction, prisma } from '../lib/prisma.js';
import { syncBudgetAlerts } from '../modules/budgets/budgetAlerts.service.js';
import { notify } from '../modules/notifications/notifications.service.js';
import { processDueRecurring } from '../modules/recurring/recurring.service.js';
import { totalsFor } from '../modules/reports/reports.queries.js';
import { getSettings, userToday } from '../modules/settings/settings.service.js';

async function remindUpcoming(userId: string, today: IsoDate) {
  const { currency, reminderDays } = await getSettings(userId);
  const upcoming = await prisma.recurringTransaction.findMany({
    where: { userId, type: 'EXPENSE', isActive: true, nextDate: { gt: toDb(today), lte: toDb(addDays(today, reminderDays)) } },
    include: { account: true },
  });
  for (const r of upcoming) {
    const date = fromDb(r.nextDate!);
    const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(r.nextDate!);
    await notify(prisma, userId, {
      type: 'RECURRING_UPCOMING',
      title: `${r.title} is due on ${day}`,
      body: `${formatMoney(r.amount, currency)} will be recorded from ${r.account.name}.`,
      link: '/recurring',
      dedupeKey: `recurring:${r.id}:${date}`,
    });
  }
}

async function summarizeLastMonth(userId: string, today: IsoDate) {
  const start = addMonths(monthStart(today), -1);
  const month = monthKey(start);
  const dedupeKey = `summary:${month}`;
  if (await prisma.notification.findUnique({ where: { userId_dedupeKey: { userId, dedupeKey } } })) return;
  const totals = await totalsFor(userId, start, monthEnd(start));
  if (!totals.transactionCount) return;
  const { currency } = await getSettings(userId);
  const rate = totals.savingsRate === null ? '' : ` That is a savings rate of ${totals.savingsRate}%.`;
  await notify(prisma, userId, {
    type: 'MONTHLY_SUMMARY',
    title: `Your ${monthName(month)} summary is ready`,
    body: `Income ${formatMoney(totals.income, currency)}, expenses ${formatMoney(totals.expenses, currency)}, net ${formatMoney(totals.net, currency)}.${rate}`,
    link: `/reports?month=${month}`,
    dedupeKey,
  });
}

/** Work that depends on the date. Running it again changes nothing, so it is safe at every sign-in and every hour. */
export async function runUserJobs(userId: string) {
  const today = await userToday(userId);
  await processDueRecurring(userId, today);
  await remindUpcoming(userId, today);
  await summarizeLastMonth(userId, today);
  await inTransaction((tx) => syncBudgetAlerts(userId, tx));
}
