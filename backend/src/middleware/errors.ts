import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { Prisma } from '../lib/prisma.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'NOT_FOUND', `There is no ${req.method} ${req.path} endpoint.`));
}

function translate(error: unknown): AppError | null {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    return error.code === 'LIMIT_FILE_SIZE'
      ? new AppError(413, 'FILE_TOO_LARGE', 'The picture is too large. Choose one under 2 MB.')
      : new AppError(400, 'BAD_REQUEST', 'The upload could not be read.');
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return new AppError(409, 'CONFLICT', 'That already exists.');
    if (error.code === 'P2003') return new AppError(409, 'CONFLICT', 'A related record is missing or still in use.');
    if (error.code === 'P2025') return new AppError(404, 'NOT_FOUND', 'The record was not found.');
    if (error.code === 'P2034') return new AppError(409, 'CONFLICT', 'Someone changed this at the same moment. Please try again.');
  }
  // body-parser marks its own errors with a type.
  const type = (error as { type?: string })?.type;
  if (type === 'entity.parse.failed') return new AppError(400, 'BAD_REQUEST', 'The request is not valid JSON.');
  if (type === 'entity.too.large') return new AppError(413, 'TOO_LARGE', 'The request is too large.');
  return null;
}

// Express recognises an error handler by its four parameters.
export function errorHandler(error: unknown, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error);
  const known = translate(error);
  if (!known) logger.error({ err: error, method: req.method, path: req.path }, 'Unexpected error');
  const { status, code, message, details } =
    known ?? new AppError(500, 'INTERNAL_ERROR', 'Something went wrong on our side. Please try again.');
  res.status(status).json({ error: { code, message, ...(details && { details }) } });
}
