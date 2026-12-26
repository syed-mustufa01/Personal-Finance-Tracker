import { Router } from 'express';
import { z } from 'zod';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { Category, createCategoryBody, deleteCategoryQuery, listCategoriesQuery, updateCategoryBody } from './categories.schema.js';
import { createCategory, deleteCategory, listCategories, updateCategory } from './categories.service.js';

export const categoriesRouter = Router();
const tag = 'Categories';

route(
  categoriesRouter,
  { method: 'get', path: '/categories', tag, summary: 'List categories', query: listCategoriesQuery, response: z.array(Category) },
  ({ auth, query }) => listCategories(auth.userId, query.type),
);

route(
  categoriesRouter,
  {
    method: 'post',
    path: '/categories',
    tag,
    summary: 'Create a category',
    body: createCategoryBody,
    response: Category,
    status: 201,
    errors: { 409: 'The name is taken' },
  },
  ({ auth, body }) => createCategory(auth.userId, body),
);

route(
  categoriesRouter,
  {
    method: 'patch',
    path: '/categories/:id',
    tag,
    summary: 'Change a category',
    params: idParams,
    body: updateCategoryBody,
    response: Category,
    errors: { 409: 'The name is taken, or a default category would be renamed' },
  },
  ({ auth, params, body }) => updateCategory(auth.userId, params.id, body),
);

route(
  categoriesRouter,
  {
    method: 'delete',
    path: '/categories/:id',
    tag,
    summary: 'Delete a category',
    description: 'Its transactions move to another category. Its budget limits are removed.',
    params: idParams,
    query: deleteCategoryQuery,
    errors: { 409: 'Default categories cannot be deleted' },
  },
  ({ auth, params, query }) => deleteCategory(auth.userId, params.id, query.moveTo),
);
