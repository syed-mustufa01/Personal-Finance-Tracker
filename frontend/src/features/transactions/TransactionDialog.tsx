import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { AccountsReady } from '@/components/shared/AccountsReady';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Transaction, TransactionType } from '@/lib/types';
import { TransactionForm } from './TransactionForm';

interface DialogState {
  open: boolean;
  type?: TransactionType;
  transaction?: Transaction;
}
interface DialogActions {
  openNew: (type?: TransactionType) => void;
  openEdit: (transaction: Transaction) => void;
}
const Context = createContext<DialogActions | null>(null);

/** One dialog for the whole app, so a transaction can be added from any page. */
export function TransactionDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DialogState>({ open: false });
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const actions = useMemo<DialogActions>(
    () => ({ openNew: (type) => setState({ open: true, type }), openEdit: (transaction) => setState({ open: true, transaction }) }),
    [],
  );
  const { transaction, type } = state;
  return (
    <Context value={actions}>
      {children}
      <Dialog open={state.open} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{transaction ? 'Edit transaction' : 'Add transaction'}</DialogTitle>
            <DialogDescription>
              {transaction?.recurringId ? 'This changes only this entry, not the schedule behind it.' : 'Balances, budgets and reports update when you save.'}
            </DialogDescription>
          </DialogHeader>
          <AccountsReady>
            <TransactionForm transaction={transaction} initialType={type} onDone={close} />
          </AccountsReady>
        </DialogContent>
      </Dialog>
    </Context>
  );
}

export function useTransactionDialog() {
  const actions = useContext(Context);
  if (!actions) throw new Error('useTransactionDialog needs a TransactionDialogProvider above it');
  return actions;
}
