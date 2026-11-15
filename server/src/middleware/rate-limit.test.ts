import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

describe('login rate limit', () => {
  it('returns 429 after 10 attempts from one client', async () => {
    const app = createApp();
    let last = 0;
    for (let i = 0; i < 11; i++) {
      const res = await request(app)
        .post('/api/v1/admin/auth/login')
        .send({ email: 'ratelimit@test.local', password: 'whatever-password' });
      last = res.status;
    }
    expect(last).toBe(429);
  });
});
