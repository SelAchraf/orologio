import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { AppError } from '../lib/errors.js';
import { errorHandler } from './error-handler.js';

function appThrowing(err: unknown) {
  const app = express();
  app.get('/', () => {
    throw err;
  });
  app.use(errorHandler);
  return app;
}

describe('errorHandler', () => {
  it('maps AppError to its status and code', async () => {
    const res = await request(appThrowing(AppError.conflict('Duplicate SKU'))).get('/');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: { code: 'CONFLICT', message: 'Duplicate SKU' } });
  });

  it('hides unexpected error messages', async () => {
    const res = await request(appThrowing(new Error('secret db password in message'))).get('/');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    });
  });
});
