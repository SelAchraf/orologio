import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import {
  requireAuth,
  currentUser,
  SESSION_COOKIE,
  sessionCookieOptions,
} from '../../middleware/auth.js';
import { loginRateLimit, passwordChangeRateLimit } from '../../middleware/rate-limit.js';
import { changePasswordSchema, loginSchema, updateMeSchema } from './auth.schemas.js';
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

authRouter.patch('/me', requireAuth, validate(updateMeSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof updateMeSchema>(res);
    res.json({ user: await authService.updateProfile(currentUser(res).id, body.fullName) });
  } catch (err) {
    next(err);
  }
});

/** Self-service password change; also completes the forced first-login change (D-040). */
authRouter.post(
  '/password',
  requireAuth,
  passwordChangeRateLimit,
  validate(changePasswordSchema),
  async (req, res, next) => {
    try {
      const { body } = getInput<typeof changePasswordSchema>(res);
      const token = (req.cookies as Record<string, string>)[SESSION_COOKIE] ?? '';
      const user = await authService.changePassword(
        currentUser(res).id,
        token,
        body.currentPassword,
        body.newPassword,
      );
      res.json({ user });
    } catch (err) {
      next(err);
    }
  },
);
