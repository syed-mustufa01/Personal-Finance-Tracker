import { z } from 'zod';
import { hexColor, iconName, Id, text, TransactionType } from '../../lib/schemas.js';

export const Category = z.object({
  id: Id,
  type: TransactionType,
  name: z.string(),
  icon: z.string(),
  color: z.string(),
  isDefault: z.boolean(),
  transactionCount: z.number(),
});

export const createCategoryBody = z.object({ type: TransactionType, name: text(40, 'A name'), icon: iconName, color: hexColor });
export const updateCategoryBody = createCategoryBody.omit({ type: true }).partial();
export const listCategoriesQuery = z.object({ type: TransactionType.optional() });
export const deleteCategoryQuery = z.object({
  moveTo: z.uuid().optional().meta({ description: 'Category that takes over the transactions. Defaults to "Other".' }),
});
