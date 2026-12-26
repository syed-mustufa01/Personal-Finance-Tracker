import { z } from 'zod';
import { ContributionType, GoalStatus } from '../../generated/prisma/enums.js';
import { DateOut, hexColor, iconName, Id, isoDate, Money, optionalText, positiveMoney, text } from '../../lib/schemas.js';

export const Goal = z.object({
  id: Id,
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  targetAmount: Money,
  targetDate: DateOut.nullable(),
  status: z.enum(GoalStatus),
  completedAt: z.string().nullable(),
  saved: Money,
  remaining: Money.meta({ description: 'Never below zero' }),
  percent: z.number().meta({ description: 'Can be above 100' }),
  monthlyNeeded: Money.nullable().meta({ description: 'To reach the target by its date. Null without a date or once reached.' }),
});

export const Contribution = z.object({
  id: Id,
  type: z.enum(ContributionType),
  amount: Money,
  date: DateOut,
  note: z.string().nullable(),
  account: z.object({ id: Id, name: z.string() }).nullable(),
});
export const GoalDetail = Goal.extend({ contributions: z.array(Contribution) });

export const goalBody = z.object({
  name: text(60, 'A name'),
  targetAmount: positiveMoney,
  targetDate: isoDate.nullish().transform((v) => v ?? null),
  icon: iconName.default('piggy-bank'),
  color: hexColor.default('#059669'),
});
export const goalStatusBody = z.object({ status: z.enum(GoalStatus) });
export const contributionBody = z.object({
  type: z.enum(ContributionType).default('DEPOSIT'),
  amount: positiveMoney,
  date: isoDate,
  accountId: z.uuid('Choose an account').nullish().transform((v) => v ?? null)
    .meta({ description: 'The account the money leaves, or returns to. Null if it is not one you track.' }),
  note: optionalText(300),
});
export const contributionParams = z.object({ id: z.uuid(), contributionId: z.uuid() });
