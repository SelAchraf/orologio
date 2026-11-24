import type { RequestHandler } from 'express';
import { env } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { getSessionUser, type SessionUser } from '../modules/auth/auth.service.js';
import type { UserRole } from '../generated/prisma/enums.js';

export const SESSION_COOKIE = 'orologio_admin_session';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function sessionCookieOptions(expires?: Date) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/api/v1/admin',
    ...(expires ? { expires } : {}),
  };
}

/**
 * CSRF guard for cookie-authenticated, state-changing requests: the browser must send an
 * Origin matching the configured client origin. SameSite=Strict is the first line of defence;
 * this is the second.
 */
function hasTrustedOrigin(origin: string | undefined): boolean {
  return origin === env.CLIENT_ORIGIN;
}

/** Loads the session user into res.locals.user, or fails with 401. */
export const requireAuth: RequestHandler = async (req, res, next) => {
  try {
    const token = (req.cookies as Record<string, string | undefined>)[SESSION_COOKIE];
    if (!token) throw AppError.unauthorized();

    if (!SAFE_METHODS.has(req.method) && !hasTrustedOrigin(req.get('origin'))) {
      throw AppError.forbidden('Cross-site request rejected');
    }

    const user = await getSessionUser(token);
    if (!user) {
      res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
      throw AppError.unauthorized('Session expired or invalid');
    }

    res.locals.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

/** Requires one of the given roles. Must run after requireAuth. */
export function requireRole(...roles: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as SessionUser | undefined;
    if (!user) return next(AppError.unauthorized());
    if (!roles.includes(user.role)) return next(AppError.forbidden());
    next();
  };
}

/**
 * Blocks a user whose password was set by an admin until they choose their own (D-040).
 * Must run after requireAuth; `/admin/auth/*` stays reachable so they can do it.
 */
export const requirePasswordChanged: RequestHandler = (_req, res, next) => {
  const user = res.locals.user as SessionUser | undefined;
  if (!user) return next(AppError.unauthorized());
  if (user.mustChangePassword) {
    return next(
      new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Choose a new password before continuing'),
    );
  }
  next();
};

export function currentUser(res: { locals: Record<string, unknown> }): SessionUser {
  return res.locals.user as SessionUser;
}
