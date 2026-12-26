import { Router } from 'express';
import { z } from 'zod';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { Budget, BudgetSummary, createBudgetBody, monthParams, updateBudgetBody } from './budgets.schema.js';
import { copyPreviousBudget, createBudget, deleteBudget, getBudgetForMonth, listBudgets, updateBudget } from './budgets.service.js';

export const budgetsRouter = Router();
const tag = 'Budgets';

route(
  budgetsRouter,
  { method: 'get', path: '/budgets', tag, summary: 'List all monthly budgets, newest first', response: z.array(BudgetSummary) },
  ({ auth }) => listBudgets(auth.userId),
);

route(
  budgetsRouter,
  {
    method: 'get',
    path: '/budgets/month/:month',
    tag,
    summary: 'The budget of one month with actual spending',
    description: '`budget` is null when that month has none.',
    params: monthParams,
    response: z.object({ budget: Budget.nullable() }),
  },
  async ({ auth, params }) => ({ budget: await getBudgetForMonth(auth.userId, params.month) }),
);

route(
  budgetsRouter,
  {
    method: 'post',
    path: '/budgets',
    tag,
    summary: 'Create a monthly budget',
    body: createBudgetBody,
    response: Budget,
    status: 201,
    errors: { 409: 'That month already has a budget' },
  },
  ({ auth, body }) => createBudget(auth.userId, body),
);

route(
  budgetsRouter,
  {
    method: 'post',
    path: '/budgets/month/:month/copy-previous',
    tag,
    summary: 'Create a budget from the latest earlier one',
    params: monthParams,
    response: Budget,
    status: 201,
    errors: { 404: 'There is no earlier budget', 409: 'That month already has a budget' },
  },
  ({ auth, params }) => copyPreviousBudget(auth.userId, params.month),
);

route(
  budgetsRouter,
  {
    method: 'put',
    path: '/budgets/:id',
    tag,
    summary: 'Change a budget',
    description: 'Replaces all of its category limits.',
    params: idParams,
    body: updateBudgetBody,
    response: Budget,
  },
  ({ auth, params, body }) => updateBudget(auth.userId, params.id, body),
);

route(budgetsRouter, { method: 'delete', path: '/budgets/:id', tag, summary: 'Delete a budget', params: idParams }, ({ auth, params }) =>
  deleteBudget(auth.userId, params.id),
);
