import { Router } from 'express';
import { z } from 'zod';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { Recurring, recurringBody, recurringStatusBody, updateRecurringBody } from './recurring.schema.js';
import { createRecurring, deleteRecurring, listRecurring, setRecurringActive, updateRecurring } from './recurring.service.js';

export const recurringRouter = Router();
const tag = 'Recurring transactions';

route(recurringRouter, { method: 'get', path: '/recurring', tag, summary: 'List schedules', response: z.array(Recurring) }, ({ auth }) =>
  listRecurring(auth.userId),
);

route(
  recurringRouter,
  {
    method: 'post',
    path: '/recurring',
    tag,
    summary: 'Create a schedule',
    description: 'Due dates from the start date up to today are recorded at once.',
    body: recurringBody,
    response: Recurring,
    status: 201,
    errors: { 409: 'The same schedule already exists' },
  },
  ({ auth, body }) => createRecurring(auth.userId, body),
);

route(
  recurringRouter,
  {
    method: 'put',
    path: '/recurring/:id',
    tag,
    summary: 'Change a schedule',
    description: 'Applies to future dates only.',
    params: idParams,
    body: updateRecurringBody,
    response: Recurring,
    errors: { 409: 'The same schedule already exists' },
  },
  ({ auth, params, body }) => updateRecurring(auth.userId, params.id, body),
);

route(
  recurringRouter,
  {
    method: 'patch',
    path: '/recurring/:id/status',
    tag,
    summary: 'Pause or resume a schedule',
    params: idParams,
    body: recurringStatusBody,
    response: Recurring,
  },
  ({ auth, params, body }) => setRecurringActive(auth.userId, params.id, body.isActive),
);

route(
  recurringRouter,
  {
    method: 'delete',
    path: '/recurring/:id',
    tag,
    summary: 'Delete a schedule',
    description: 'Transactions it already recorded are kept.',
    params: idParams,
  },
  ({ auth, params }) => deleteRecurring(auth.userId, params.id),
);
