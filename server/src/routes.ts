import { Router } from 'express';
import { healthRouter } from './modules/health/health.router.js';
import { authRouter } from './modules/auth/auth.router.js';
import {
  adminCategoriesRouter,
  publicCategoriesRouter,
} from './modules/categories/categories.router.js';
import { requireAuth, requireRole } from './middleware/auth.js';

/** All API routes, mounted under /api/v1. */
export const apiRouter = Router();

// Public
apiRouter.use('/health', healthRouter);
apiRouter.use('/categories', publicCategoriesRouter);

// Admin: authentication endpoints are public; everything else under /admin requires ADMIN.
export const adminRouter = Router();
adminRouter.use('/auth', authRouter);
adminRouter.use(requireAuth, requireRole('ADMIN'));
adminRouter.use('/categories', adminCategoriesRouter);

apiRouter.use('/admin', adminRouter);
