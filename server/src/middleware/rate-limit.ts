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
