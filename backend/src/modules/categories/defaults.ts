import type { TransactionType } from '../../generated/prisma/enums.js';

interface DefaultCategory {
  type: TransactionType;
  name: string;
  icon: string;
  color: string;
}

const group = (type: TransactionType, rows: [name: string, icon: string, color: string][]): DefaultCategory[] =>
  rows.map(([name, icon, color]) => ({ type, name, icon, color }));

/** Where transactions go when their category is deleted. */
export const FALLBACK = { INCOME: 'Other Income', EXPENSE: 'Other Expenses' } as const;

export const DEFAULT_CATEGORIES = [
  ...group('INCOME', [
    ['Salary', 'briefcase', '#059669'],
    ['Freelancing', 'laptop', '#0284c7'],
    ['Business', 'store', '#1e3a8a'],
    ['Investments', 'trending-up', '#7c3aed'],
    ['Rental Income', 'key-round', '#b45309'],
    [FALLBACK.INCOME, 'circle-plus', '#64748b'],
  ]),
  ...group('EXPENSE', [
    ['Food and Dining', 'utensils', '#e07a1f'],
    ['Shopping', 'shopping-bag', '#c2417c'],
    ['Transportation', 'car', '#2563eb'],
    ['Housing and Rent', 'house', '#1e3a8a'],
    ['Utilities', 'zap', '#ca9a04'],
    ['Healthcare', 'heart-pulse', '#dc4545'],
    ['Education', 'graduation-cap', '#6d4fc4'],
    ['Entertainment', 'clapperboard', '#0e8fa3'],
    ['Subscriptions', 'repeat', '#4d7c0f'],
    ['Travel', 'plane', '#0d9668'],
    [FALLBACK.EXPENSE, 'circle-ellipsis', '#64748b'],
  ]),
];
