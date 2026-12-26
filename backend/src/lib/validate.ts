import { z } from 'zod';
import { AppError } from './errors.js';

/** Checks one part of a request. Unknown fields are dropped, so they can never reach the database. */
export function parseOrThrow(schema: unknown, value: unknown): unknown {
  if (!(schema instanceof z.ZodType)) return undefined;
  const result = schema.safeParse(value ?? {});
  if (result.success) return result.data;
  throw new AppError(
    422,
    'VALIDATION_ERROR',
    'Some of the information is not valid.',
    result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  );
}
