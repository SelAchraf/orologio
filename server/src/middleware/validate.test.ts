import { describe, expect, it } from 'vitest';
import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { getInput, validate } from './validate.js';
import { errorHandler } from './error-handler.js';

const schemas = {
  body: z.object({ quantity: z.coerce.number().int().positive() }),
  query: z.object({ page: z.coerce.number().int().min(1).default(1) }),
  params: z.object({ slug: z.string().min(1) }),
};

function buildApp() {
  const app = express();
  app.use(express.json());
  app.post('/items/:slug', validate(schemas), (_req, res) => {
    res.json(getInput<typeof schemas>(res));
  });
  app.use(errorHandler);
  return app;
}

describe('validate middleware', () => {
  it('parses and coerces body, query and params', async () => {
    const res = await request(buildApp()).post('/items/rolex?page=2').send({ quantity: '3' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      body: { quantity: 3 },
      query: { page: 2 },
      params: { slug: 'rolex' },
    });
  });

  it('returns 400 VALIDATION_ERROR with field paths', async () => {
    const res = await request(buildApp()).post('/items/rolex').send({ quantity: -1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual([expect.objectContaining({ path: 'quantity' })]);
  });
});
