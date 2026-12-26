import { z } from 'zod';
import * as enums from '../generated/prisma/enums.js';

export const TransactionType = z.enum(enums.TransactionType);
export const AccountType = z.enum(enums.AccountType);
export const PaymentMethod = z.enum(enums.PaymentMethod);
export const Frequency = z.enum(enums.RecurrenceFrequency);
export const Currency = z.enum(enums.Currency);

/* ---------- Input ---------- */

const amountText = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^-?\d+(\.\d+)?$/.test(v), 'Enter an amount in numbers, such as 1250.50');

const upTo12Digits = (v: string) => /^-?\d{1,12}(\.|$)/.test(v);
const twoDecimals = (v: string) => /^-?\d+(\.\d{1,2})?$/.test(v);

/** Rules run in order and stop at the first failure, so people see one clear message. */
const amount = (extra: (v: string) => string | null) =>
  amountText.superRefine((v, ctx) => {
    const message = !twoDecimals(v)
      ? 'Use at most two decimal places'
      : !upTo12Digits(v)
        ? 'That amount is too large'
        : extra(v);
    if (message) ctx.addIssue({ code: 'custom', message });
  });

export const positiveMoney = amount((v) => (Number(v) > 0 ? null : 'The amount must be greater than zero'));
export const signedMoney = amount(() => null);

export const isoDate = z.iso
  .date('Enter a real date as YYYY-MM-DD')
  .refine((v) => v >= '1970-01-01' && v <= '2100-12-31', 'Choose a year between 1970 and 2100');
export const isoMonth = z.string().regex(/^(19[7-9]\d|20\d\d)-(0[1-9]|1[0-2])$/, 'Enter a month as YYYY-MM');

export const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Choose a color such as #0f766e')
  .transform((v) => v.toLowerCase());
export const iconName = z.string().regex(/^[a-z0-9-]{1,40}$/, 'Choose an icon from the list');

/** Control characters have no place in names and notes, and would break exports. */
// eslint-disable-next-line no-control-regex
const clean = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
export const text = (max: number, label = 'This field') =>
  z.string().transform(clean).pipe(z.string().min(1, `${label} is required`).max(max, `Use at most ${max} characters`));
export const optionalText = (max: number) =>
  z
    .string()
    .transform(clean)
    .pipe(z.string().max(max, `Use at most ${max} characters`))
    .transform((v) => v || null)
    .nullish()
    .transform((v) => v ?? null);

export const idParams = z.object({ id: z.uuid('That is not a valid id') });

export const pageQuery = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};

export const rangeQuery = z
  .object({ from: isoDate, to: isoDate })
  .refine((r) => r.from <= r.to, { message: 'The end date must not be before the start date', path: ['to'] })
  .refine((r) => Date.parse(r.to) - Date.parse(r.from) <= 5 * 366 * 86_400_000, {
    message: 'Choose a range of five years or less',
    path: ['to'],
  });

/* ---------- Output ---------- */

export const Money = z.string().regex(/^-?\d+\.\d{2}$/).meta({ description: 'Decimal amount as text', example: '1250.50' });
export const DateOut = z.string().meta({ format: 'date', example: '2026-03-31' });
export const Timestamp = z.iso.datetime();
export const Id = z.uuid();
export const PageMeta = z.object({
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
});
export const pageMeta = (page: number, pageSize: number, total: number) => ({
  page,
  pageSize,
  total,
  totalPages: Math.max(1, Math.ceil(total / pageSize)),
});
export const CategoryRef = z.object({ id: Id, name: z.string(), icon: z.string(), color: z.string() });
export const AccountRef = z.object({ id: Id, name: z.string(), type: AccountType });
