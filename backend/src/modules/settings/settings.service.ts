import type { z } from 'zod';
import { type IsoDate, todayIn } from '../../lib/dates.js';
import { invalidField } from '../../lib/errors.js';
import { type Db, prisma } from '../../lib/prisma.js';
import type { updateSettingsBody } from './settings.schema.js';

export const getSettings = (userId: string, db: Db = prisma) => db.userSettings.findUniqueOrThrow({ where: { userId } });

export const updateSettings = (userId: string, data: z.output<typeof updateSettingsBody>) =>
  prisma.userSettings.update({ where: { userId }, data });

/** The current date where the user is, which can differ from the server's. */
export async function userToday(userId: string, db: Db = prisma): Promise<IsoDate> {
  return todayIn((await getSettings(userId, db)).timezone);
}

/** Recorded money has already moved. Payments still to come belong in a recurring schedule. */
export async function assertNotFuture(userId: string, date: IsoDate, db: Db = prisma) {
  if (date > (await userToday(userId, db))) throw invalidField('date', 'The date cannot be in the future');
}
