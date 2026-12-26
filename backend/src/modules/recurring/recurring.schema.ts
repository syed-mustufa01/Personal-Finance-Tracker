import { z } from 'zod';
import {
  AccountRef, CategoryRef, DateOut, Frequency, Id, isoDate, Money, optionalText, PaymentMethod, positiveMoney, text, TransactionType,
} from '../../lib/schemas.js';

export const Recurring = z.object({
  id: Id,
  type: TransactionType,
  title: z.string(),
  amount: Money,
  paymentMethod: PaymentMethod,
  notes: z.string().nullable(),
  frequency: Frequency,
  startDate: DateOut,
  endDate: DateOut.nullable(),
  nextDate: DateOut.nullable().meta({ description: 'Null once the schedule has ended' }),
  isActive: z.boolean(),
  account: AccountRef,
  category: CategoryRef,
});

export const recurringBody = z.object({
  type: TransactionType,
  title: text(120, 'A title'),
  amount: positiveMoney,
  accountId: z.uuid('Choose an account'),
  categoryId: z.uuid('Choose a category'),
  paymentMethod: PaymentMethod,
  notes: optionalText(1000),
  frequency: Frequency,
  startDate: isoDate,
  endDate: isoDate.nullish().transform((v) => v ?? null),
});

export const updateRecurringBody = recurringBody.omit({ type: true, startDate: true });
export const recurringStatusBody = z.object({ isActive: z.boolean() });
