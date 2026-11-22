import { Router } from 'express';
import { healthRouter } from './modules/health/health.router.js';
import { authRouter } from './modules/auth/auth.router.js';
import {
  adminCategoriesRouter,
  publicCategoriesRouter,
} from './modules/categories/categories.router.js';
import { adminBrandsRouter, publicBrandsRouter } from './modules/brands/brands.router.js';
import { adminProductsRouter, publicProductsRouter } from './modules/products/products.router.js';
import {
  adminAttributesRouter,
  publicAttributesRouter,
} from './modules/attributes/attributes.router.js';
import { adminInventoryRouter } from './modules/inventory/inventory.router.js';
import { adminSettingsRouter, publicSettingsRouter } from './modules/settings/settings.router.js';
import { adminPagesRouter, publicPagesRouter } from './modules/pages/pages.router.js';
import { adminFaqRouter } from './modules/faq/faq.router.js';
import { adminDashboardRouter } from './modules/dashboard/dashboard.router.js';
import { adminDeliveryRouter, publicDeliveryRouter } from './modules/delivery/delivery.router.js';
import { publicOrdersRouter } from './modules/orders/orders.router.js';
import { adminOrdersRouter } from './modules/orders/admin-orders.router.js';
import { adminBoutiqueRouter } from './modules/boutique/boutique.router.js';
import { requireAuth, requireRole } from './middleware/auth.js';

/** All API routes, mounted under /api/v1. */
export const apiRouter = Router();

// Public
apiRouter.use('/health', healthRouter);
apiRouter.use('/categories', publicCategoriesRouter);
apiRouter.use('/brands', publicBrandsRouter);
apiRouter.use('/products', publicProductsRouter);
apiRouter.use('/attributes', publicAttributesRouter);
apiRouter.use('/settings', publicSettingsRouter);
apiRouter.use('/pages', publicPagesRouter);
apiRouter.use('/delivery-rates', publicDeliveryRouter);
apiRouter.use('/orders', publicOrdersRouter);

// Admin: authentication endpoints are public; everything else under /admin requires ADMIN.
export const adminRouter = Router();
adminRouter.use('/auth', authRouter);
adminRouter.use(requireAuth, requireRole('ADMIN'));
adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/brands', adminBrandsRouter);
adminRouter.use('/products', adminProductsRouter);
adminRouter.use('/attributes', adminAttributesRouter);
adminRouter.use('/inventory', adminInventoryRouter);
adminRouter.use('/delivery-rates', adminDeliveryRouter);
adminRouter.use('/orders', adminOrdersRouter);
adminRouter.use('/boutique-sales', adminBoutiqueRouter);
adminRouter.use('/settings', adminSettingsRouter);
adminRouter.use('/pages', adminPagesRouter);
adminRouter.use('/faq', adminFaqRouter);
adminRouter.use('/dashboard', adminDashboardRouter);

apiRouter.use('/admin', adminRouter);
