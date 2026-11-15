import type { RequestHandler } from 'express';
import type { z } from 'zod';

/**
 * Request validation convention.
 *
 * Routes declare Zod schemas for body, query and params. The parsed, typed values are stored
 * in `res.locals.input` (Express 5 exposes `req.query` as a getter, so it cannot be reassigned).
 * Handlers read them with `getInput(res)`. Validation failures reach the error handler as ZodError
 * and are returned as 400 VALIDATION_ERROR.
 */
export interface RequestSchemas {
  body?: z.ZodType;
  query?: z.ZodType;
  params?: z.ZodType;
}

export type ValidatedInput<S extends RequestSchemas> = {
  body: S['body'] extends z.ZodType ? z.output<S['body']> : undefined;
  query: S['query'] extends z.ZodType ? z.output<S['query']> : undefined;
  params: S['params'] extends z.ZodType ? z.output<S['params']> : undefined;
};

export function validate<S extends RequestSchemas>(schemas: S): RequestHandler {
  return (req, res, next) => {
    try {
      res.locals.input = {
        body: schemas.body ? schemas.body.parse(req.body) : undefined,
        query: schemas.query ? schemas.query.parse(req.query) : undefined,
        params: schemas.params ? schemas.params.parse(req.params) : undefined,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function getInput<S extends RequestSchemas>(res: {
  locals: Record<string, unknown>;
}): ValidatedInput<S> {
  return res.locals.input as ValidatedInput<S>;
}
