import type { IsoDate } from '../../lib/dates.js';
import { dec } from '../../lib/money.js';
import { type Db, Prisma, prisma } from '../../lib/prisma.js';

/**
 * Every change to an account, as (account_id, date, change). This is the one
 * definition of what moves a balance; balances, history and trends all use it.
 */
export const movements = (userId: string) => Prisma.sql`
  SELECT id, account_id, date, created_at, type::text AS kind, title,
         CASE type WHEN 'INCOME' THEN amount ELSE -amount END AS change
    FROM transactions WHERE user_id = ${userId}::uuid
  UNION ALL
  SELECT t.id, t.from_account_id, t.date, t.created_at, 'TRANSFER_OUT', 'Transfer to ' || a.name, -t.amount
    FROM account_transfers t JOIN accounts a ON a.id = t.to_account_id WHERE t.user_id = ${userId}::uuid
  UNION ALL
  SELECT t.id, t.to_account_id, t.date, t.created_at, 'TRANSFER_IN', 'Transfer from ' || a.name, t.amount
    FROM account_transfers t JOIN accounts a ON a.id = t.from_account_id WHERE t.user_id = ${userId}::uuid
  UNION ALL
  SELECT c.id, c.account_id, c.date, c.created_at,
         CASE c.type WHEN 'DEPOSIT' THEN 'SAVED' ELSE 'WITHDRAWN' END,
         CASE c.type WHEN 'DEPOSIT' THEN 'Saved for ' ELSE 'Withdrawn from ' END || g.name,
         CASE c.type WHEN 'DEPOSIT' THEN -c.amount ELSE c.amount END
    FROM savings_contributions c JOIN savings_goals g ON g.id = c.goal_id
   WHERE c.user_id = ${userId}::uuid AND c.account_id IS NOT NULL`;

export async function accountBalances(userId: string, db: Db = prisma) {
  const rows = await db.$queryRaw<{ id: string; balance: string; count: number }[]>`
    SELECT a.id, (a.opening_balance + COALESCE(SUM(m.change), 0))::text AS balance, COUNT(m.id)::int AS count
      FROM accounts a LEFT JOIN (${movements(userId)}) m ON m.account_id = a.id
     WHERE a.user_id = ${userId}::uuid
     GROUP BY a.id`;
  return new Map(rows.map((r) => [r.id, { balance: dec(r.balance), count: r.count }]));
}

/** The user's total balance at the end of each day in the range. */
export async function balanceTrend(userId: string, from: IsoDate, to: IsoDate) {
  return prisma.$queryRaw<{ date: string; balance: string }[]>`
    WITH m AS (${movements(userId)}),
         opening AS (
           SELECT COALESCE((SELECT SUM(opening_balance) FROM accounts WHERE user_id = ${userId}::uuid), 0)
                + COALESCE((SELECT SUM(change) FROM m WHERE date < ${from}::date), 0) AS value),
         daily AS (SELECT date, SUM(change) AS change FROM m WHERE date BETWEEN ${from}::date AND ${to}::date GROUP BY date)
    SELECT d::date::text AS date,
           ((SELECT value FROM opening) + COALESCE(SUM(daily.change) OVER (ORDER BY d), 0))::numeric(16, 2)::text AS balance
      FROM generate_series(${from}::date, ${to}::date, interval '1 day') d LEFT JOIN daily ON daily.date = d::date
     ORDER BY d`;
}
