import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { Prisma } from '../generated/prisma/client.js';
import { AppError, type ErrorResponse } from '../lib/errors.js';
import { logger } from '../lib/logger.js';

/** Final 404 for unmatched routes. */
export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(AppError.notFound(`Route ${req.method} ${req.path} not found`));
};

function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  if (err instanceof ZodError) {
    return new AppError(
      400,
      'VALIDATION_ERROR',
      'Request validation failed',
      err.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Image exceeds the 5 MB limit'
        : `Upload rejected: ${err.code}`;
    return new AppError(400, 'UPLOAD_ERROR', message);
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002')
      return AppError.conflict('A record with the same unique value already exists');
    if (err.code === 'P2025') return AppError.notFound();
    if (err.code === 'P2003') return AppError.conflict('Operation conflicts with related records');
  }

  // express.json() body parse failures carry a `type` and 4xx status
  if (typeof err === 'object' && err !== null && 'type' in err && 'status' in err) {
    const status = Number((err as { status: unknown }).status);
    if (status >= 400 && status < 500) {
      return new AppError(status, 'BAD_REQUEST', 'Malformed request body');
    }
  }

  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
}

/**
 * Central error handler. Converts known errors to a stable envelope and never leaks
 * stack traces or internal messages for unexpected failures.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = toAppError(err);

  if (appError.statusCode >= 500) {
    logger.error(
      { err, reqId: req.id, method: req.method, url: req.originalUrl },
      'Unhandled error',
    );
  }

  const body: ErrorResponse = {
    error: {
      code: appError.code,
      message: appError.message,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
    },
  };

  res.status(appError.statusCode).json(body);
};
