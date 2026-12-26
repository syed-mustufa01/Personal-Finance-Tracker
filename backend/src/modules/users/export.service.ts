import { fromDb } from '../../lib/dates.js';
import { money } from '../../lib/money.js';
import { prisma } from '../../lib/prisma.js';

const byDate = { orderBy: { date: 'asc' } } as const;

/** Everything the user entered, without internal ids of the user, password hashes or session data. */
export async function exportUserData(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: {
      settings: { omit: { userId: true, updatedAt: true } },
      accounts: true,
      categories: true,
      transactions: { ...byDate, include: { account: true, category: true } },
      recurring: { include: { account: true, category: true } },
      transfers: { ...byDate, include: { fromAccount: true, toAccount: true } },
      budgets: { orderBy: { month: 'asc' }, include: { items: { include: { category: true } } } },
      goals: { include: { contributions: { ...byDate, include: { account: true } } } },
      notifications: { orderBy: { createdAt: 'asc' } },
    },
  });

  return {
    format: 'mizan-export',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: { name: user.name, email: user.email, memberSince: user.createdAt.toISOString() },
    settings: user.settings,
    accounts: user.accounts.map((a) => ({
      name: a.name,
      type: a.type,
      openingBalance: money(a.openingBalance),
      archived: a.isArchived,
    })),
    categories: user.categories.map((c) => ({ name: c.name, type: c.type, icon: c.icon, color: c.color, isDefault: c.isDefault })),
    transactions: user.transactions.map((t) => ({
      date: fromDb(t.date),
      type: t.type,
      title: t.title,
      amount: money(t.amount),
      category: t.category.name,
      account: t.account.name,
      paymentMethod: t.paymentMethod,
      notes: t.notes,
      recurring: Boolean(t.recurringId),
    })),
    recurringTransactions: user.recurring.map((r) => ({
      title: r.title,
      type: r.type,
      amount: money(r.amount),
      frequency: r.frequency,
      startDate: fromDb(r.startDate),
      endDate: r.endDate && fromDb(r.endDate),
      nextDate: r.nextDate && fromDb(r.nextDate),
      active: r.isActive,
      category: r.category.name,
      account: r.account.name,
      paymentMethod: r.paymentMethod,
      notes: r.notes,
    })),
    transfers: user.transfers.map((t) => ({
      date: fromDb(t.date),
      from: t.fromAccount.name,
      to: t.toAccount.name,
      amount: money(t.amount),
      note: t.note,
    })),
    budgets: user.budgets.map((b) => ({
      month: fromDb(b.month).slice(0, 7),
      totalLimit: money(b.totalLimit),
      categories: b.items.map((i) => ({ category: i.category.name, limit: money(i.limit) })),
    })),
    savingsGoals: user.goals.map((g) => ({
      name: g.name,
      targetAmount: money(g.targetAmount),
      targetDate: g.targetDate && fromDb(g.targetDate),
      status: g.status,
      contributions: g.contributions.map((c) => ({
        date: fromDb(c.date),
        type: c.type,
        amount: money(c.amount),
        account: c.account?.name ?? null,
        note: c.note,
      })),
    })),
    notifications: user.notifications.map((n) => ({
      type: n.type,
      title: n.title,
      body: n.body,
      createdAt: n.createdAt.toISOString(),
      read: Boolean(n.readAt),
    })),
  };
}
