import { z } from 'zod';
import {
  AccountRef, CategoryRef, DateOut, Frequency, Id, isoDate, Money, optionalText, PageMeta, pageQuery, PaymentMethod, positiveMoney, text, TransactionType,
} from '../../lib/schemas.js';

export const Transaction = z.object({
  id: Id,
  type: TransactionType,
  title: z.string(),
  amount: Money,
  date: DateOut,
  paymentMethod: PaymentMethod,
  notes: z.string().nullable(),
  recurringId: Id.nullable(),
  account: AccountRef,
  category: CategoryRef,
});

export const updateTransactionBody = z.object({
  type: TransactionType,
  title: text(120, 'A title'),
  amount: positiveMoney,
  accountId: z.uuid('Choose an account'),
  categoryId: z.uuid('Choose a category'),
  date: isoDate,
  paymentMethod: PaymentMethod,
  notes: optionalText(1000),
});

export const createTransactionBody = updateTransactionBody.extend({
  recurring: z
    .object({ frequency: Frequency, endDate: isoDate.nullish().transform((v) => v ?? null) })
    .nullish()
    .meta({ description: 'Repeats the transaction, starting on its date' }),
});

const ids = z
  .string()
  .transform((v) => v.split(',').filter(Boolean))
  .pipe(z.array(z.uuid()).max(100));

const filters = {
  type: TransactionType.optional(),
  search: z.string().trim().max(100).optional().meta({ description: 'Looks in titles, notes and category names' }),
  categoryIds: ids.optional().meta({ description: 'Category ids, separated by commas' }),
  accountId: z.uuid().optional(),
  paymentMethod: PaymentMethod.optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  minAmount: z.coerce.number().min(0).max(1e12).optional(),
  maxAmount: z.coerce.number().min(0).max(1e12).optional(),
  sort: z.enum(['date', 'amount', 'title']).default('date'),
  order: z.enum(['asc', 'desc']).default('desc'),
};

type Range = { from?: string; to?: string; minAmount?: number; maxAmount?: number };
const datesInOrder = (q: Range) => !q.from || !q.to || q.from <= q.to;
const amountsInOrder = (q: Range) => q.minAmount === undefined || q.maxAmount === undefined || q.minAmount <= q.maxAmount;
const datesMessage = { message: 'The end date must not be before the start date', path: ['to'] };
const amountsMessage = { message: 'The highest amount must not be below the lowest', path: ['maxAmount'] };

export const exportTransactionsQuery = z.object(filters).refine(datesInOrder, datesMessage).refine(amountsInOrder, amountsMessage);
export const listTransactionsQuery = z
  .object({ ...filters, ...pageQuery })
  .refine(datesInOrder, datesMessage)
  .refine(amountsInOrder, amountsMessage);

export const TransactionPage = z.object({
  data: z.array(Transaction),
  meta: PageMeta,
  totals: z.object({ income: Money, expenses: Money }).meta({ description: 'Over every match, not only this page' }),
});
