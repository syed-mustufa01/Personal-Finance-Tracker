import { z } from 'zod';
import { AccountType, DateOut, hexColor, Id, Money, PageMeta, pageQuery, signedMoney, text } from '../../lib/schemas.js';

export const Account = z.object({
  id: Id,
  name: z.string(),
  type: AccountType,
  color: z.string(),
  openingBalance: Money,
  balance: Money.meta({ description: 'Opening balance plus every movement up to today' }),
  isArchived: z.boolean(),
  hasActivity: z.boolean(),
});

export const createAccountBody = z.object({
  name: text(60, 'A name'),
  type: AccountType,
  openingBalance: signedMoney.default('0').meta({ description: 'Negative when money is owed' }),
  color: hexColor.default('#0f766e'),
});
export const updateAccountBody = z.object({
  name: text(60, 'A name').optional(),
  type: AccountType.optional(),
  openingBalance: signedMoney.optional(),
  color: hexColor.optional(),
  isArchived: z.boolean().optional(),
});

export const activityQuery = z.object(pageQuery);
export const Activity = z.object({
  data: z.array(
    z.object({
      id: Id,
      kind: z.enum(['INCOME', 'EXPENSE', 'TRANSFER_IN', 'TRANSFER_OUT', 'SAVED', 'WITHDRAWN']),
      title: z.string(),
      date: DateOut,
      change: Money,
      balanceAfter: Money,
    }),
  ),
  meta: PageMeta,
});
