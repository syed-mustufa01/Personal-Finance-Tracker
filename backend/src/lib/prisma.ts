import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { Prisma, PrismaClient } from '../generated/prisma/client.js';

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
});

export { Prisma };
/** Either the client or an open transaction, so services can join a caller's transaction. */
export type Db = Prisma.TransactionClient;

export const inTransaction = <T>(work: (tx: Db) => Promise<T>) =>
  prisma.$transaction(work, { timeout: 15_000, maxWait: 10_000 });
