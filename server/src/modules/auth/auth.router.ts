import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import {
  requireAuth,
  currentUser,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '../../middleware/auth.js';
import { loginRateLimit } from '../../middleware/rate-limit.js';
import { loginSchema } from './auth.schemas.js';
import * as authService from './auth.service.js';

export const authRouter = Router();

authRouter.post('/login', loginRateLimit, validate(loginSchema), async (req, res, next) => {
  try {
    const { body } = getInput<typeof loginSchema>(res);
    const { token, expiresAt, user } = await authService.login(body.email, body.password, {
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions(expiresAt));
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const token = (req.cookies as Record<string, string>)[SESSION_COOKIE] ?? '';
    await authService.logout(token);
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, (_req, res) => {
  res.json({ user: currentUser(res) });
});
