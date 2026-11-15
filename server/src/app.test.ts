import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';

describe('createApp', () => {
  it('responds with security headers and hides x-powered-by', async () => {
    const res = await request(createApp()).get('/__scaffold_probe__');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
