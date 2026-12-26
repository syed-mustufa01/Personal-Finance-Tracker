import type { z } from 'zod';
import type { TransactionType } from '../../generated/prisma/enums.js';
import { conflict, invalidField, notFound } from '../../lib/errors.js';
import { type Db, inTransaction, prisma } from '../../lib/prisma.js';
import { syncBudgetAlerts } from '../budgets/budgetAlerts.service.js';
import type { createCategoryBody, updateCategoryBody } from './categories.schema.js';
import { FALLBACK } from './defaults.js';

const withCount = { _count: { select: { transactions: true } } } as const;
const present = <T extends { _count: { transactions: number } }>(c: T) => ({ ...c, transactionCount: c._count.transactions });

export async function listCategories(userId: string, type?: TransactionType) {
  const rows = await prisma.category.findMany({
    where: { userId, type },
    include: withCount,
    orderBy: [{ type: 'asc' }, { isDefault: 'desc' }, { createdAt: 'asc' }, { name: 'asc' }],
  });
  return rows.map(present);
}

/** Throws unless the category is this user's and of the right type. */
export async function requireCategory(db: Db, userId: string, id: string, type: TransactionType) {
  const category = await db.category.findFirst({ where: { id, userId } });
  if (!category) throw invalidField('categoryId', 'Choose one of your categories');
  if (category.type !== type) throw invalidField('categoryId', `Choose an ${type.toLowerCase()} category`);
  return category;
}

async function assertNameFree(userId: string, type: TransactionType, name: string, exceptId?: string) {
  const taken = await prisma.category.findFirst({
    where: { userId, type, name: { equals: name, mode: 'insensitive' }, id: exceptId ? { not: exceptId } : undefined },
  });
  if (taken) throw conflict(`You already have a category named "${taken.name}".`);
}

async function findOwn(userId: string, id: string) {
  const category = await prisma.category.findFirst({ where: { id, userId } });
  if (!category) throw notFound('The category');
  return category;
}

export async function createCategory(userId: string, data: z.output<typeof createCategoryBody>) {
  await assertNameFree(userId, data.type, data.name);
  return present(await prisma.category.create({ data: { ...data, userId }, include: withCount }));
}

export async function updateCategory(userId: string, id: string, data: z.output<typeof updateCategoryBody>) {
  const category = await findOwn(userId, id);
  if (data.name && data.name !== category.name) {
    if (category.isDefault) throw conflict('Default categories keep their name. You can change the icon and color.');
    await assertNameFree(userId, category.type, data.name, id);
  }
  return present(await prisma.category.update({ where: { id }, data, include: withCount }));
}

/** Deleting a category never deletes money records: they move to another category first. */
export async function deleteCategory(userId: string, id: string, moveTo?: string) {
  const category = await findOwn(userId, id);
  if (category.isDefault) throw conflict('Default categories cannot be deleted.');
  if (moveTo === id) throw invalidField('moveTo', 'Choose a different category');

  await inTransaction(async (tx) => {
    const target = moveTo
      ? await requireCategory(tx, userId, moveTo, category.type)
      : await tx.category.findFirstOrThrow({ where: { userId, type: category.type, isDefault: true, name: FALLBACK[category.type] } });
    const move = { where: { userId, categoryId: id }, data: { categoryId: target.id } };
    await tx.transaction.updateMany(move);
    await tx.recurringTransaction.updateMany(move);
    await tx.budgetItem.deleteMany({ where: { userId, categoryId: id } });
    await tx.category.delete({ where: { id } });
    await syncBudgetAlerts(userId, tx);
  });
}
