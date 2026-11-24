import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';

function limiter(windowMs: number, limit: number) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(AppError.tooManyRequests()),
  });
}

/** Login attempts per IP: 10 per 15 minutes. */
export const loginRateLimit = limiter(15 * 60 * 1000, 10);

/** Self-service password changes per IP: 10 per 15 minutes, counted apart from logins (D-040). */
export const passwordChangeRateLimit = limiter(15 * 60 * 1000, 10);

/** Website order submissions per IP: 10 per hour (idempotent retries count too). */
export const orderRateLimit = limiter(60 * 60 * 1000, 10);

/** Cart/checkout quotes per IP: 120 per 15 minutes. */
export const quoteRateLimit = limiter(15 * 60 * 1000, 120);
