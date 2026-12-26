export interface FieldIssue {
  path: string;
  message: string;
}

/** An expected failure, with a message that is safe to show to the user. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: FieldIssue[],
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: FieldIssue[]) => new AppError(400, 'BAD_REQUEST', message, details);
export const unauthorized = (message = 'Please sign in to continue.') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message: string) => new AppError(403, 'FORBIDDEN', message);
export const notFound = (what: string) => new AppError(404, 'NOT_FOUND', `${what} was not found.`);
export const conflict = (message: string) => new AppError(409, 'CONFLICT', message);
/** The request is well formed, but one field breaks a business rule. */
export const invalidField = (path: string, message: string) =>
  new AppError(422, 'VALIDATION_ERROR', message, [{ path, message }]);
