import { Router } from 'express';
import { z } from 'zod';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { Account, Activity, activityQuery, createAccountBody, updateAccountBody } from './accounts.schema.js';
import { accountActivity, createAccount, deleteAccount, getAccount, listAccounts, updateAccount } from './accounts.service.js';

export const accountsRouter = Router();
const tag = 'Accounts';

route(accountsRouter, { method: 'get', path: '/accounts', tag, summary: 'List accounts with balances', response: z.array(Account) }, ({ auth }) =>
  listAccounts(auth.userId),
);

route(
  accountsRouter,
  {
    method: 'post',
    path: '/accounts',
    tag,
    summary: 'Create an account',
    body: createAccountBody,
    response: Account,
    status: 201,
    errors: { 409: 'The name is taken' },
  },
  ({ auth, body }) => createAccount(auth.userId, body),
);

route(
  accountsRouter,
  { method: 'get', path: '/accounts/:id', tag, summary: 'Read one account', params: idParams, response: Account },
  ({ auth, params }) => getAccount(auth.userId, params.id),
);

route(
  accountsRouter,
  {
    method: 'get',
    path: '/accounts/:id/activity',
    tag,
    summary: 'Account history with a running balance',
    description: 'Income, expenses, transfers and savings movements, newest first.',
    params: idParams,
    query: activityQuery,
    response: Activity,
  },
  ({ auth, params, query }) => accountActivity(auth.userId, params.id, query),
);

route(
  accountsRouter,
  {
    method: 'patch',
    path: '/accounts/:id',
    tag,
    summary: 'Change, archive or restore an account',
    params: idParams,
    body: updateAccountBody,
    response: Account,
    errors: { 409: 'The name is taken, or active schedules use the account' },
  },
  ({ auth, params, body }) => updateAccount(auth.userId, params.id, body),
);

route(
  accountsRouter,
  {
    method: 'delete',
    path: '/accounts/:id',
    tag,
    summary: 'Delete an unused account',
    params: idParams,
    errors: { 409: 'The account has history; archive it instead' },
  },
  ({ auth, params }) => deleteAccount(auth.userId, params.id),
);
