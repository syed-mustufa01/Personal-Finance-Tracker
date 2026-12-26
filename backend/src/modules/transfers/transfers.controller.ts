import { Router } from 'express';
import { route } from '../../lib/route.js';
import { idParams } from '../../lib/schemas.js';
import { listTransfersQuery, Transfer, transferBody, TransferPage } from './transfers.schema.js';
import { createTransfer, deleteTransfer, listTransfers, updateTransfer } from './transfers.service.js';

export const transfersRouter = Router();
const tag = 'Transfers';

route(
  transfersRouter,
  { method: 'get', path: '/transfers', tag, summary: 'List transfers', query: listTransfersQuery, response: TransferPage },
  ({ auth, query }) => listTransfers(auth.userId, query),
);

route(
  transfersRouter,
  {
    method: 'post',
    path: '/transfers',
    tag,
    summary: 'Move money between two of your accounts',
    description: 'A transfer changes both balances and is never counted as income or spending.',
    body: transferBody,
    response: Transfer,
    status: 201,
  },
  ({ auth, body }) => createTransfer(auth.userId, body),
);

route(
  transfersRouter,
  { method: 'put', path: '/transfers/:id', tag, summary: 'Change a transfer', params: idParams, body: transferBody, response: Transfer },
  ({ auth, params, body }) => updateTransfer(auth.userId, params.id, body),
);

route(transfersRouter, { method: 'delete', path: '/transfers/:id', tag, summary: 'Delete a transfer', params: idParams }, ({ auth, params }) =>
  deleteTransfer(auth.userId, params.id),
);
