import request from 'supertest';
import type { Express } from 'express';
import { env } from '../config/env.js';
import { createTestUser, TEST_PASSWORD, testUsername } from './users.js';

/** Logs in a freshly created admin and returns a request helper that carries the session cookie and Origin. */
export async function adminSession(app: Express, email: string) {
  await createTestUser(email);
  const login = await request(app)
    .post('/api/v1/admin/auth/login')
    .send({ username: testUsername(email), password: TEST_PASSWORD });
  const cookie = (login.headers['set-cookie'] as unknown as string[])[0]!;

  const withAuth = (req: request.Test) =>
    req.set('Cookie', cookie).set('Origin', env.CLIENT_ORIGIN);
  return {
    get: (url: string) => withAuth(request(app).get(url)),
    post: (url: string) => withAuth(request(app).post(url)),
    patch: (url: string) => withAuth(request(app).patch(url)),
    put: (url: string) => withAuth(request(app).put(url)),
    delete: (url: string) => withAuth(request(app).delete(url)),
  };
}
