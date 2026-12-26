import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { ApiError } from './api';
import { cleanAmount } from './money';

/** Mirrors the API's rules, so most mistakes show before anything is sent. The API checks again. */
const amountPattern = /^-?\d{1,12}(\.\d{1,2})?$/;
export const amountField = z
  .string()
  .transform(cleanAmount)
  .pipe(
    z
      .string()
      .min(1, 'Enter an amount')
      .regex(amountPattern, 'Enter an amount such as 1250.50')
      .refine((v) => Number(v) > 0, 'The amount must be greater than zero'),
  );
export const signedAmountField = z.string().transform(cleanAmount).pipe(z.string().regex(amountPattern, 'Enter an amount such as 1250.50'));
export const dateField = z.string().min(1, 'Choose a date');
export const emailField = z.string().trim().min(1, 'Enter your email').pipe(z.email('Enter a valid email address'));
export const passwordField = z
  .string()
  .min(10, 'Use at least 10 characters')
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Use at most 72 characters')
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), 'Use at least one letter and one number');

export const messageOf = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');

/** Shows the API's field messages next to their fields, and anything else as a toast. */
export function showFormError<T extends FieldValues>(form: UseFormReturn<T, unknown, never> | UseFormReturn<T>, error: unknown) {
  const target = form as UseFormReturn<T>;
  const values = target.getValues();
  const known = error instanceof ApiError ? error.details.filter((d) => d.path.split('.')[0]! in values) : [];
  known.forEach((d, i) => target.setError(d.path as Path<T>, { message: d.message }, { shouldFocus: i === 0 }));
  if (!known.length) toast.error(messageOf(error));
}
