import { z } from 'zod';
import { AccountRef, DateOut, Id, isoDate, Money, optionalText, PageMeta, pageQuery, positiveMoney } from '../../lib/schemas.js';

export const Transfer = z.object({
  id: Id,
  amount: Money,
  date: DateOut,
  note: z.string().nullable(),
  fromAccount: AccountRef,
  toAccount: AccountRef,
});

export const transferBody = z
  .object({ fromAccountId: z.uuid('Choose an account'), toAccountId: z.uuid('Choose an account'), amount: positiveMoney, date: isoDate, note: optionalText(300) })
  .refine((t) => t.fromAccountId !== t.toAccountId, { message: 'Choose two different accounts', path: ['toAccountId'] });

export const listTransfersQuery = z.object({ ...pageQuery, accountId: z.uuid().optional() });
export const TransferPage = z.object({ data: z.array(Transfer), meta: PageMeta });
