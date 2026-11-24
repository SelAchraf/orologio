import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { currentUser } from '../../middleware/auth.js';
import {
  addBarcodeSchema,
  addVariantSchema,
  barcodeParamsSchema,
  adminListProductsSchema,
  createProductSchema,
  productParamsSchema,
  productSlugSchema,
  publicListProductsSchema,
  updateProductSchema,
  updateVariantSchema,
  variantParamsSchema,
} from './products.schemas.js';
import * as products from './products.service.js';
import * as barcodes from './barcodes.service.js';
import { adminProductImagesRouter } from './images.router.js';
import { parseAttributeFilters } from '../attributes/attributes.schemas.js';

export const publicProductsRouter = Router();

publicProductsRouter.get('/', validate(publicListProductsSchema), async (req, res, next) => {
  try {
    const { query } = getInput<typeof publicListProductsSchema>(res);
    res.json(await products.listPublic(query, parseAttributeFilters(req.query)));
  } catch (err) {
    next(err);
  }
});

publicProductsRouter.get('/:slug', validate(productSlugSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof productSlugSchema>(res);
    res.json({ product: await products.getPublicBySlug(params.slug) });
  } catch (err) {
    next(err);
  }
});

export const adminProductsRouter = Router();

adminProductsRouter.use('/:id/images', adminProductImagesRouter);

adminProductsRouter.get('/', validate(adminListProductsSchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof adminListProductsSchema>(res);
    res.json(await products.listAdmin(query));
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.post('/', validate(createProductSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createProductSchema>(res);
    res.status(201).json({ product: await products.create(body, currentUser(res).id) });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.get('/:id', validate(productParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof productParamsSchema>(res);
    res.json({ product: await products.getAdmin(params.id) });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.patch('/:id', validate(updateProductSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateProductSchema>(res);
    res.json({ product: await products.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.delete('/:id', validate(productParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof productParamsSchema>(res);
    await products.remove(params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.post('/:id/variants', validate(addVariantSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof addVariantSchema>(res);
    res
      .status(201)
      .json({ product: await products.addVariant(params.id, body, currentUser(res).id) });
  } catch (err) {
    next(err);
  }
});

adminProductsRouter.patch(
  '/:id/variants/:variantId',
  validate(updateVariantSchema),
  async (_req, res, next) => {
    try {
      const { params, body } = getInput<typeof updateVariantSchema>(res);
      res.json({ product: await products.updateVariant(params.id, params.variantId, body) });
    } catch (err) {
      next(err);
    }
  },
);

adminProductsRouter.delete(
  '/:id/variants/:variantId',
  validate(variantParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof variantParamsSchema>(res);
      res.json({ product: await products.removeVariant(params.id, params.variantId) });
    } catch (err) {
      next(err);
    }
  },
);

/** Supplier barcodes of an existing variant (D-043). */
adminProductsRouter.post(
  '/:id/variants/:variantId/barcodes',
  validate(addBarcodeSchema),
  async (_req, res, next) => {
    try {
      const { params, body } = getInput<typeof addBarcodeSchema>(res);
      const barcode = await barcodes.addBarcode(
        params.id,
        params.variantId,
        body.code,
        currentUser(res).id,
      );
      res.status(201).json({ barcode });
    } catch (err) {
      next(err);
    }
  },
);

adminProductsRouter.delete(
  '/:id/variants/:variantId/barcodes/:barcodeId',
  validate(barcodeParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof barcodeParamsSchema>(res);
      await barcodes.removeBarcode(params.id, params.variantId, params.barcodeId);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
