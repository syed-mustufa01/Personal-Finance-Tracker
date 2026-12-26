import type { AccountType, DateFormat, Frequency, PaymentMethod } from './types';

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CREDIT_CARD: 'Credit card',
  DEBIT_CARD: 'Debit card',
  DIGITAL_WALLET: 'Digital wallet',
};

export const ACCOUNT_TYPES: Record<AccountType, string> = {
  CASH: 'Cash',
  BANK: 'Bank account',
  CREDIT_CARD: 'Credit card',
  DEBIT_CARD: 'Debit card',
  DIGITAL_WALLET: 'Digital wallet',
};

/** The method people most likely used when they pick an account. */
export const METHOD_FOR_ACCOUNT: Record<AccountType, PaymentMethod> = {
  CASH: 'CASH',
  BANK: 'BANK_TRANSFER',
  CREDIT_CARD: 'CREDIT_CARD',
  DEBIT_CARD: 'DEBIT_CARD',
  DIGITAL_WALLET: 'DIGITAL_WALLET',
};

export const FREQUENCIES: Record<Frequency, string> = {
  DAILY: 'Every day',
  WEEKLY: 'Every week',
  BIWEEKLY: 'Every two weeks',
  MONTHLY: 'Every month',
  QUARTERLY: 'Every three months',
  YEARLY: 'Every year',
};

export const DATE_FORMATS: DateFormat[] = ['DMY_TEXT', 'DMY_SLASH', 'MDY_SLASH', 'YMD_DASH'];

export const SWATCHES = [
  '#047857', '#0e8fa3', '#0284c7', '#2563eb', '#1e3a8a', '#6d4fc4', '#7c3aed', '#c2417c', '#dc4545', '#e07a1f', '#ca9a04', '#4d7c0f', '#8b5e34', '#64748b',
];
