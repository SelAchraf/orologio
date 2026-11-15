import { Router } from 'express';
import { healthRouter } from './modules/health/health.router.js';

/** All API routes, mounted under /api/v1. */
export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
