import { randomBytes } from 'node:crypto';
import { addDays, addMonths, type IsoDate, monthEnd, monthStart, toDb, todayIn } from '../src/lib/dates.js';
import { type Prisma, prisma } from '../src/lib/prisma.js';
import { runUserJobs } from '../src/jobs/userJobs.js';
import { register } from '../src/modules/auth/auth.service.js';
import { createBudget } from '../src/modules/budgets/budgets.service.js';
import { addContribution, createGoal, setGoalStatus } from '../src/modules/goals/goals.service.js';
import { eraseUser } from '../src/modules/users/users.service.js';

/*
 * Creates one demo user with about a year of made-up records. The numbers come
 * from a fixed random sequence, so every run gives the same picture relative to
 * today. Running it again replaces the demo user and touches nobody else.
 */

const EMAIL = 'demo@mizan.example';
const MONTHS = 13;
const today = todayIn('UTC');

let state = 20260101;
/** Mulberry32: small, repeatable, and good enough for sample data. */
function random() {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
}
const between = (min: number, max: number) => (min + random() * (max - min)).toFixed(2);
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;

type Method = 'CASH' | 'BANK_TRANSFER' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'DIGITAL_WALLET';
type AccountKey = 'cash' | 'bank' | 'card' | 'wallet';

interface Habit {
  category: string;
  titles: readonly string[];
  perMonth: number;
  min: number;
  max: number;
  account: AccountKey;
  method: Method;
}

const HABITS: Habit[] = [
  { category: 'Food and Dining', titles: ['Weekly groceries', 'Farmers market', 'Corner bakery', 'Lunch with team', 'Dinner out', 'Coffee beans'], perMonth: 9, min: 9, max: 92, account: 'card', method: 'CREDIT_CARD' },
  { category: 'Transportation', titles: ['Fuel', 'Train ticket', 'Ride home', 'Parking'], perMonth: 4, min: 6, max: 58, account: 'card', method: 'CREDIT_CARD' },
  { category: 'Shopping', titles: ['Running shoes', 'Desk lamp', 'Winter jacket', 'Kitchen supplies', 'Books'], perMonth: 2, min: 24, max: 165, account: 'card', method: 'CREDIT_CARD' },
  { category: 'Entertainment', titles: ['Cinema tickets', 'Concert', 'Board game', 'Museum visit'], perMonth: 2, min: 12, max: 74, account: 'wallet', method: 'DIGITAL_WALLET' },
  { category: 'Healthcare', titles: ['Pharmacy', 'Dentist check-up', 'Eye test'], perMonth: 1, min: 14, max: 120, account: 'bank', method: 'DEBIT_CARD' },
  { category: 'Other Expenses', titles: ['Haircut', 'Birthday gift', 'Charity donation'], perMonth: 1, min: 15, max: 60, account: 'cash', method: 'CASH' },
];

const SCHEDULES = [
  { title: 'Monthly salary', type: 'INCOME', category: 'Salary', amount: '4850.00', day: 1, account: 'bank', method: 'BANK_TRANSFER' },
  { title: 'Apartment rent', type: 'EXPENSE', category: 'Housing and Rent', amount: '1380.00', day: 2, account: 'bank', method: 'BANK_TRANSFER' },
  { title: 'Home internet', type: 'EXPENSE', category: 'Utilities', amount: '45.00', day: 8, account: 'bank', method: 'DEBIT_CARD' },
  { title: 'Music streaming', type: 'EXPENSE', category: 'Subscriptions', amount: '11.99', day: 12, account: 'card', method: 'CREDIT_CARD' },
  { title: 'Cloud storage', type: 'EXPENSE', category: 'Subscriptions', amount: '9.99', day: 18, account: 'card', method: 'CREDIT_CARD' },
  { title: 'Gym membership', type: 'EXPENSE', category: 'Healthcare', amount: '39.00', day: 28, account: 'bank', method: 'DEBIT_CARD' },
] as const;

async function seed() {
  const password = process.env.SEED_DEMO_PASSWORD || `demo-${randomBytes(6).toString('hex')}1`;
  const previous = await prisma.user.findUnique({ where: { email: EMAIL } });
  if (previous) await eraseUser(previous.id);
  const user = await register({ name: 'Amira Rahman', email: EMAIL, password, currency: 'USD', timezone: 'UTC' });
  const userId = user.id;
  const firstMonth = addMonths(monthStart(today), -(MONTHS - 1));

  const categories = new Map((await prisma.category.findMany({ where: { userId } })).map((c) => [c.name, c]));
  const pets = await prisma.category.create({ data: { userId, type: 'EXPENSE', name: 'Pet care', icon: 'paw-print', color: '#8b5e34' } });
  categories.set(pets.name, pets);

  const cash = await prisma.account.update({
    where: { userId_name: { userId, name: 'Cash' } },
    data: { openingBalance: '180.00' },
  });
  const newAccount = (name: string, type: 'BANK' | 'CREDIT_CARD' | 'DIGITAL_WALLET', openingBalance: string, color: string) =>
    prisma.account.create({ data: { userId, name, type, openingBalance, color } });
  const bank = await newAccount('Everyday checking', 'BANK', '6240.00', '#1d4ed8');
  const card = await newAccount('Travel credit card', 'CREDIT_CARD', '-320.45', '#b45309');
  const wallet = await newAccount('Phone wallet', 'DIGITAL_WALLET', '95.00', '#7c3aed');
  const accounts = { cash, bank, card, wallet };

  const rows: Prisma.TransactionCreateManyInput[] = [];
  const add = (date: IsoDate, type: 'INCOME' | 'EXPENSE', category: string, title: string, amount: string, account: AccountKey, paymentMethod: Method, notes?: string) => {
    if (date > today) return;
    rows.push({ userId, type, title, amount, paymentMethod, notes, date: toDb(date), accountId: accounts[account].id, categoryId: categories.get(category)!.id });
  };

  for (let m = 0; m < MONTHS; m++) {
    const start = addMonths(firstMonth, m);
    const lastDay = Number(monthEnd(start).slice(8));
    const day = (n: number) => addDays(start, Math.min(n, lastDay) - 1);
    const anyDay = () => day(1 + Math.floor(random() * lastDay));
    // Spending rises a little around the holidays and in summer.
    const season = ['12', '07', '08'].includes(start.slice(5, 7)) ? 1.25 : 1;

    for (const habit of HABITS) {
      const times = Math.max(1, Math.round(habit.perMonth * (0.8 + random() * 0.4) * season));
      for (let i = 0; i < times; i++) {
        add(anyDay(), 'EXPENSE', habit.category, pick(habit.titles), between(habit.min, habit.max), habit.account, habit.method);
      }
    }
    add(day(9), 'EXPENSE', 'Utilities', 'Electricity and water', between(82, 148), 'bank', 'BANK_TRANSFER');
    if (random() > 0.25) add(day(16), 'INCOME', 'Freelancing', pick(['Website project', 'Logo design', 'Consulting call']), between(280, 960), 'bank', 'BANK_TRANSFER', 'Invoice paid');
    if (m % 3 === 1) add(day(20), 'INCOME', 'Investments', 'Fund dividend', between(60, 140), 'bank', 'BANK_TRANSFER');
    if (m % 3 === 2) add(day(14), 'EXPENSE', 'Pet care', 'Vet visit', between(45, 110), 'bank', 'DEBIT_CARD');
    if (m % 4 === 2) add(day(6), 'EXPENSE', 'Education', 'Online course', between(49, 129), 'card', 'CREDIT_CARD');
    if (m === 7) {
      add(day(11), 'EXPENSE', 'Travel', 'Flights to Lisbon', '412.60', 'card', 'CREDIT_CARD', 'Two return tickets');
      add(day(13), 'EXPENSE', 'Travel', 'Guesthouse, four nights', '386.00', 'card', 'CREDIT_CARD');
    }

    for (const s of SCHEDULES) {
      const date = day(s.day);
      // The current month is left to the schedules themselves.
      if (m < MONTHS - 1) add(date, s.type, s.category, s.title, s.amount, s.account, s.method);
    }
  }
  await prisma.transaction.createMany({ data: rows });

  // Card bills are paid at the month's end: the spending on the card, moved from the bank.
  for (let m = 0; m < MONTHS - 1; m++) {
    const start = addMonths(firstMonth, m);
    const spent = await prisma.transaction.aggregate({
      where: { userId, accountId: card.id, date: { gte: toDb(start), lte: toDb(monthEnd(start)) } },
      _sum: { amount: true },
    });
    if (spent._sum.amount) {
      await prisma.accountTransfer.create({
        data: { userId, fromAccountId: bank.id, toAccountId: card.id, amount: spent._sum.amount, date: toDb(monthEnd(start)), note: 'Card bill' },
      });
    }
    for (const [to, amount, n] of [[cash, '60.00', 3], [wallet, '90.00', 4]] as const) {
      await prisma.accountTransfer.create({ data: { userId, fromAccountId: bank.id, toAccountId: to.id, amount, date: toDb(addDays(start, n)) } });
    }
  }

  for (const s of SCHEDULES) {
    const startDate = toDb(addDays(monthStart(today), s.day - 1));
    await prisma.recurringTransaction.create({
      data: {
        userId, title: s.title, type: s.type, amount: s.amount, frequency: 'MONTHLY', startDate, nextDate: startDate, paymentMethod: s.method,
        accountId: accounts[s.account].id, categoryId: categories.get(s.category)!.id,
      },
    });
  }

  const goal = async (name: string, icon: string, color: string, targetAmount: string, targetDate: IsoDate | null, monthly: [amount: number, fromMonth: number, toMonth: number]) => {
    const { id } = await createGoal(userId, { name, icon, color, targetAmount, targetDate });
    for (let m = monthly[1]; m <= monthly[2]; m++) {
      const date = addDays(addMonths(firstMonth, m), 4);
      if (date <= today) await addContribution(userId, id, { type: 'DEPOSIT', amount: String(monthly[0]), date, accountId: bank.id, note: null });
    }
    return id;
  };
  await goal('Emergency Fund', 'shield-check', '#047857', '9000.00', addMonths(today, 8), [450, 0, 12]);
  await goal('Vacation', 'plane', '#0284c7', '2400.00', addMonths(today, 5), [180, 5, 12]);
  await goal('Home Purchase', 'house', '#1e3a8a', '40000.00', addMonths(today, 48), [400, 2, 12]);
  await goal('New Car', 'car', '#b45309', '12000.00', null, [150, 8, 12]);
  await setGoalStatus(userId, await goal('New Laptop', 'laptop', '#7c3aed', '1500.00', null, [250, 1, 6]), 'COMPLETED');

  const limits: [category: string, limit: string][] = [
    ['Housing and Rent', '1750.00'], ['Food and Dining', '520.00'], ['Utilities', '190.00'], ['Transportation', '160.00'],
    ['Shopping', '220.00'], ['Entertainment', '110.00'], ['Healthcare', '130.00'], ['Subscriptions', '30.00'],
  ];
  for (let m = MONTHS - 6; m < MONTHS; m++) {
    await createBudget(userId, {
      month: addMonths(firstMonth, m).slice(0, 7),
      totalLimit: '3200.00',
      items: limits.map(([name, limit]) => ({ categoryId: categories.get(name)!.id, limit })),
    });
  }

  await runUserJobs(userId);
  await prisma.notification.updateMany({ where: { userId, type: 'GOAL_ACHIEVED' }, data: { readAt: new Date() } });

  console.log(`\nDemo user ready (made-up data).\n  Email:    ${EMAIL}\n  Password: ${process.env.SEED_DEMO_PASSWORD ? 'the SEED_DEMO_PASSWORD you set' : password}\n`);
}

if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_SEED !== 'true') {
  console.error('This would add a demo user to a production database. Set ALLOW_DEMO_SEED=true if that is what you want.');
  process.exit(1);
}

seed()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
