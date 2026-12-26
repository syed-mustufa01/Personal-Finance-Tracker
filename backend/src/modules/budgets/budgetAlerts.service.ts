import { fromDb, monthKey, monthName, monthStart, toDb } from '../../lib/dates.js';
import { dec, type Decimal, formatMoney, sum } from '../../lib/money.js';
import type { Db } from '../../lib/prisma.js';
import { notify } from '../notifications/notifications.service.js';
import { getSettings, userToday } from '../settings/settings.service.js';
import { budgetStatus } from './budgetMath.js';
import { monthSpending } from './budgets.service.js';

/**
 * Brings this month's budget alerts in line with the records. It runs after
 * every change that can affect spending or a limit. Each level is announced
 * once; an alert that is no longer true (the expense was deleted, the limit
 * was raised) is withdrawn, and can be announced again later.
 */
export async function syncBudgetAlerts(userId: string, tx: Db) {
  const month = toDb(monthStart(await userToday(userId, tx)));
  const { currency } = await getSettings(userId, tx);
  const budget = await tx.budget.findUnique({
    where: { userId_month: { userId, month } },
    include: { items: { include: { category: true } } },
  });

  const prefix = `budget:${monthKey(fromDb(month))}:`;
  const alerts: Parameters<typeof notify>[2][] = [];
  if (budget) {
    const spending = await monthSpending(tx, userId, month);
    const name = monthName(fromDb(month));
    const check = (key: string, label: string, limit: Decimal, spent: Decimal) => {
      const status = budgetStatus(spent, limit);
      if (status === 'ON_TRACK') return;
      const exceeded = status === 'EXCEEDED';
      const percent = spent.div(limit).times(100).toDecimalPlaces(0, 1).toString();
      alerts.push({
        type: exceeded ? 'BUDGET_EXCEEDED' : 'BUDGET_WARNING',
        title: exceeded ? `${label} is over its limit` : `${label} has reached ${percent}% of its limit`,
        body: exceeded
          ? `You have spent ${formatMoney(spent, currency)} in ${name}, ${formatMoney(spent.minus(limit), currency)} more than planned.`
          : `${formatMoney(limit.minus(spent), currency)} of ${formatMoney(limit, currency)} is left for ${name}.`,
        link: '/budgets',
        dedupeKey: `${prefix}${key}:${status}`,
      });
    };
    check('total', 'Your monthly budget', dec(budget.totalLimit), sum([...spending.values()]));
    for (const item of budget.items) {
      check(item.categoryId, `Your ${item.category.name} budget`, dec(item.limit), dec(spending.get(item.categoryId)));
    }
  }

  await tx.notification.deleteMany({
    where: {
      userId,
      type: { in: ['BUDGET_WARNING', 'BUDGET_EXCEEDED'] },
      // The prefix names the month: alerts from earlier months are history and stay.
      dedupeKey: { startsWith: prefix, notIn: alerts.map((a) => a.dedupeKey) },
    },
  });
  for (const alert of alerts) await notify(tx, userId, alert);
}
