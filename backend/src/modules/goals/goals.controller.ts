import { Router } from 'express';
import { z } from 'zod';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { contributionBody, contributionParams, Goal, goalBody, GoalDetail, goalStatusBody } from './goals.schema.js';
import { addContribution, createGoal, deleteContribution, deleteGoal, getGoal, listGoals, setGoalStatus, updateGoal } from './goals.service.js';

export const goalsRouter = Router();
const tag = 'Savings goals';

route(goalsRouter, { method: 'get', path: '/goals', tag, summary: 'List goals with progress', response: z.array(Goal) }, ({ auth }) =>
  listGoals(auth.userId),
);

route(
  goalsRouter,
  { method: 'post', path: '/goals', tag, summary: 'Create a goal', body: goalBody, response: GoalDetail, status: 201 },
  ({ auth, body }) => createGoal(auth.userId, body),
);

route(
  goalsRouter,
  { method: 'get', path: '/goals/:id', tag, summary: 'One goal with its contributions', params: idParams, response: GoalDetail },
  ({ auth, params }) => getGoal(auth.userId, params.id),
);

route(
  goalsRouter,
  { method: 'put', path: '/goals/:id', tag, summary: 'Change a goal', params: idParams, body: goalBody, response: GoalDetail },
  ({ auth, params, body }) => updateGoal(auth.userId, params.id, body),
);

route(
  goalsRouter,
  {
    method: 'patch',
    path: '/goals/:id/status',
    tag,
    summary: 'Mark a goal as completed, or reopen it',
    params: idParams,
    body: goalStatusBody,
    response: GoalDetail,
  },
  ({ auth, params, body }) => setGoalStatus(auth.userId, params.id, body.status),
);

route(
  goalsRouter,
  {
    method: 'delete',
    path: '/goals/:id',
    tag,
    summary: 'Delete a goal',
    description: 'Its contributions are removed too, so the money shows in the accounts again.',
    params: idParams,
  },
  ({ auth, params }) => deleteGoal(auth.userId, params.id),
);

route(
  goalsRouter,
  {
    method: 'post',
    path: '/goals/:id/contributions',
    tag,
    summary: 'Add money to a goal, or take it out',
    description: 'Moves money between an account and the goal. It is never counted as an expense or as income.',
    params: idParams,
    body: contributionBody,
    response: GoalDetail,
    status: 201,
    errors: { 409: 'The goal is completed' },
  },
  ({ auth, params, body }) => addContribution(auth.userId, params.id, body),
);

route(
  goalsRouter,
  {
    method: 'delete',
    path: '/goals/:id/contributions/:contributionId',
    tag,
    summary: 'Delete a contribution',
    params: contributionParams,
    response: GoalDetail,
    errors: { 409: 'Later withdrawals depend on it' },
  },
  ({ auth, params }) => deleteContribution(auth.userId, params.id, params.contributionId),
);
