import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { currentUser } from '../../middleware/auth.js';
import { createSaleSchema, searchVariantsSchema } from './boutique.schemas.js';
import * as boutique from './boutique.service.js';

/** Mounted under /admin (requireAuth + requireRole(...ADMIN_ROLES, 'SELLER') + Origin check). */
export const adminBoutiqueRouter = Router();

adminBoutiqueRouter.get('/variants', validate(searchVariantsSchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof searchVariantsSchema>(res);
    res.json({ variants: await boutique.searchVariants(query.search) });
  } catch (err) {
    next(err);
  }
});

/** 201 when the sale is recorded, 200 when the clientRequestId was already used. */
adminBoutiqueRouter.post('/', validate(createSaleSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createSaleSchema>(res);
    const { sale, created } = await boutique.createSale(body, currentUser(res).id);
    res.status(created ? 201 : 200).json({ sale });
  } catch (err) {
    next(err);
  }
});
