import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { PaymentMethod, TransactionType } from '@/lib/types';

export type Sort = 'date' | 'amount' | 'title';
export interface TransactionFilters {
  search: string;
  type: TransactionType | '';
  categoryIds: string;
  accountId: string;
  paymentMethod: PaymentMethod | '';
  from: string;
  to: string;
  minAmount: string;
  maxAmount: string;
  sort: Sort;
  order: 'asc' | 'desc';
  page: number;
}

/** Kept in the address, so a filtered list survives a reload and can be bookmarked. */
export function useTransactionFilters(fixedType?: TransactionType) {
  const [params, setParams] = useSearchParams();
  const filters = useMemo<TransactionFilters>(() => {
    const get = (key: string) => params.get(key) ?? '';
    const sort = get('sort');
    return {
      search: get('search'),
      type: fixedType ?? (get('type') as TransactionType | ''),
      categoryIds: get('categoryIds'),
      accountId: get('accountId'),
      paymentMethod: get('paymentMethod') as PaymentMethod | '',
      from: get('from'),
      to: get('to'),
      minAmount: get('minAmount'),
      maxAmount: get('maxAmount'),
      sort: sort === 'amount' || sort === 'title' ? sort : 'date',
      order: get('order') === 'asc' ? 'asc' : 'desc',
      page: Math.max(1, Number(get('page')) || 1),
    };
  }, [params, fixedType]);

  const update = useCallback(
    (changes: Partial<TransactionFilters>) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          // Any other change makes the old page number meaningless.
          if (!('page' in changes)) next.delete('page');
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, String(value));
            else next.delete(key);
          }
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const clear = useCallback(() => setParams({}, { replace: true }), [setParams]);
  return { filters, update, clear };
}

const COUNTED = ['categoryIds', 'accountId', 'paymentMethod', 'from', 'to', 'minAmount', 'maxAmount'] as const;
export const countFilters = (f: TransactionFilters) => COUNTED.filter((key) => f[key]).length;
