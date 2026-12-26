import { Router } from 'express';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import {
  createTransactionBody, exportTransactionsQuery, listTransactionsQuery, Transaction, TransactionPage, updateTransactionBody,
} from './transactions.schema.js';
import {
  createTransaction, deleteTransaction, exportTransactions, getTransaction, listTransactions, updateTransaction,
} from './transactions.service.js';

export const transactionsRouter = Router();
const tag = 'Transactions';

route(
  transactionsRouter,
  {
    method: 'get',
    path: '/transactions',
    tag,
    summary: 'Search, filter and sort transactions',
    query: listTransactionsQuery,
    response: TransactionPage,
  },
  ({ auth, query }) => listTransactions(auth.userId, query),
);

// Before /transactions/:id, which would otherwise read "export" as an id.
route(
  transactionsRouter,
  {
    method: 'get',
    path: '/transactions/export',
    tag,
    summary: 'Download matching transactions as CSV',
    query: exportTransactionsQuery,
    produces: ['text/csv'],
  },
  async ({ auth, query, res }) => {
    const csv = await exportTransactions(auth.userId, query);
    res.attachment('transactions.csv').type('text/csv').send(csv);
  },
);

route(
  transactionsRouter,
  {
    method: 'post',
    path: '/transactions',
    tag,
    summary: 'Record income or an expense',
    body: createTransactionBody,
    response: Transaction,
    status: 201,
    errors: { 409: 'The same recurring schedule already exists' },
  },
  ({ auth, body }) => createTransaction(auth.userId, body),
);

route(
  transactionsRouter,
  { method: 'get', path: '/transactions/:id', tag, summary: 'Read one transaction', params: idParams, response: Transaction },
  ({ auth, params }) => getTransaction(auth.userId, params.id),
);

route(
  transactionsRouter,
  {
    method: 'put',
    path: '/transactions/:id',
    tag,
    summary: 'Change a transaction',
    params: idParams,
    body: updateTransactionBody,
    response: Transaction,
  },
  ({ auth, params, body }) => updateTransaction(auth.userId, params.id, body),
);

route(
  transactionsRouter,
  { method: 'delete', path: '/transactions/:id', tag, summary: 'Delete a transaction', params: idParams },
  ({ auth, params }) => deleteTransaction(auth.userId, params.id),
);
