import { z } from 'zod';
import { DateFormat, Theme } from '../../generated/prisma/enums.js';
import { Currency } from '../../lib/schemas.js';

export const timezone = z.string().max(64).refine((tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'That time zone is not known');

export const Settings = z.object({
  currency: Currency,
  dateFormat: z.enum(DateFormat),
  theme: z.enum(Theme),
  timezone: z.string(),
  notifyBudgets: z.boolean(),
  notifyRecurring: z.boolean(),
  notifyGoals: z.boolean(),
  notifyMonthlySummary: z.boolean(),
  reminderDays: z.number(),
});

export const updateSettingsBody = Settings.extend({
  timezone,
  reminderDays: z.number().int().min(1, 'Choose at least 1 day').max(14, 'Choose 14 days or fewer'),
}).partial();
