/** Shapes of the API's answers. The full contract is in the API documentation at /api/docs. */

export type TransactionType = 'INCOME' | 'EXPENSE';
export type AccountType = 'CASH' | 'BANK' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'DIGITAL_WALLET';
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'DIGITAL_WALLET';
export type Frequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
export type Currency = 'USD' | 'PKR' | 'GBP' | 'EUR' | 'CAD' | 'AED' | 'INR';
export type DateFormat = 'DMY_SLASH' | 'MDY_SLASH' | 'YMD_DASH' | 'DMY_TEXT';
export type Theme = 'LIGHT' | 'DARK' | 'SYSTEM';
export type BudgetStatus = 'ON_TRACK' | 'WARNING' | 'EXCEEDED';

/** Decimal text with two places, exactly as stored. Convert only to draw or compare. */
export type Money = string;
export type IsoDate = string;

export interface Settings {
  currency: Currency;
  dateFormat: DateFormat;
  theme: Theme;
  timezone: string;
  notifyBudgets: boolean;
  notifyRecurring: boolean;
  notifyGoals: boolean;
  notifyMonthlySummary: boolean;
  reminderDays: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  createdAt: string;
  settings: Settings;
}

export interface CategoryRef {
  id: string;
  name: string;
  icon: string;
  color: string;
}
export interface Category extends CategoryRef {
  type: TransactionType;
  isDefault: boolean;
  transactionCount: number;
}

export interface AccountRef {
  id: string;
  name: string;
  type: AccountType;
}
export interface Account extends AccountRef {
  color: string;
  openingBalance: Money;
  balance: Money;
  isArchived: boolean;
  hasActivity: boolean;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  amount: Money;
  date: IsoDate;
  paymentMethod: PaymentMethod;
  notes: string | null;
  recurringId: string | null;
  account: AccountRef;
  category: CategoryRef;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export interface Page<T> {
  data: T[];
  meta: PageMeta;
}
export interface TransactionPage extends Page<Transaction> {
  totals: { income: Money; expenses: Money };
}

export interface Recurring {
  id: string;
  type: TransactionType;
  title: string;
  amount: Money;
  paymentMethod: PaymentMethod;
  notes: string | null;
  frequency: Frequency;
  startDate: IsoDate;
  endDate: IsoDate | null;
  nextDate: IsoDate | null;
  isActive: boolean;
  account: AccountRef;
  category: CategoryRef;
}

export interface Transfer {
  id: string;
  amount: Money;
  date: IsoDate;
  note: string | null;
  fromAccount: AccountRef;
  toAccount: AccountRef;
}

export interface Activity {
  id: string;
  kind: 'INCOME' | 'EXPENSE' | 'TRANSFER_IN' | 'TRANSFER_OUT' | 'SAVED' | 'WITHDRAWN';
  title: string;
  date: IsoDate;
  change: Money;
  balanceAfter: Money;
}

export interface BudgetProgress {
  limit: Money;
  spent: Money;
  remaining: Money;
  percentUsed: number;
  status: BudgetStatus;
}
export interface BudgetSummary extends BudgetProgress {
  id: string;
  month: string;
}
export interface Budget extends BudgetSummary {
  allocated: Money;
  otherSpending: Money;
  items: (BudgetProgress & { id: string; category: CategoryRef })[];
}

export interface Goal {
  id: string;
  name: string;
  icon: string;
  color: string;
  targetAmount: Money;
  targetDate: IsoDate | null;
  status: 'ACTIVE' | 'COMPLETED';
  completedAt: string | null;
  saved: Money;
  remaining: Money;
  percent: number;
  monthlyNeeded: Money | null;
}
export interface Contribution {
  id: string;
  type: 'DEPOSIT' | 'WITHDRAWAL';
  amount: Money;
  date: IsoDate;
  note: string | null;
  account: { id: string; name: string } | null;
}
export interface GoalDetail extends Goal {
  contributions: Contribution[];
}

export interface Notification {
  id: string;
  type: 'BUDGET_WARNING' | 'BUDGET_EXCEEDED' | 'RECURRING_UPCOMING' | 'GOAL_ACHIEVED' | 'MONTHLY_SUMMARY';
  title: string;
  body: string;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}
export interface NotificationPage extends Page<Notification> {
  unreadCount: number;
}

export interface Totals {
  income: Money;
  expenses: Money;
  net: Money;
  savingsRate: number | null;
  transactionCount: number;
}
export interface MonthTotal {
  month: string;
  income: Money;
  expenses: Money;
  net: Money;
  savingsRate: number | null;
}
export interface CategoryTotal extends CategoryRef {
  amount: Money;
  share: number;
  count: number;
  previousAmount: Money;
  change: number | null;
}
interface Comparison {
  previous: { from: IsoDate; to: IsoDate; totals: Totals };
  changes: { income: number | null; expenses: number | null; net: number | null };
}

export interface Dashboard extends Comparison {
  from: IsoDate;
  to: IsoDate;
  totalBalance: Money;
  totalSavings: Money;
  totals: Totals;
  accounts: Account[];
  balanceTrend: { date: IsoDate; balance: Money }[];
  months: MonthTotal[];
  expenseCategories: CategoryTotal[];
  recentTransactions: Transaction[];
  budget: Budget | null;
  goals: Goal[];
}

export interface Report extends Comparison {
  from: IsoDate;
  to: IsoDate;
  currency: Currency;
  totals: Totals & { averageDailySpending: Money; movedToSavings: Money };
  expenseCategories: CategoryTotal[];
  incomeCategories: CategoryTotal[];
  months: MonthTotal[];
  budgets: Budget[];
  largestExpenses: { id: string; title: string; amount: Money; date: IsoDate; category: string }[];
}

export interface SessionInfo {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}
