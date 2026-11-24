import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { singleImage, verifyImageContent } from '../../middleware/upload.js';
import {
  categoryParamsSchema,
  createCategorySchema,
  updateCategorySchema,
} from './categories.schemas.js';
import * as categories from './categories.service.js';

/** Public: GET /categories */
export const publicCategoriesRouter = Router();

publicCategoriesRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ categories: await categories.listPublic() });
  } catch (err) {
    next(err);
  }
});

/** Admin: /admin/categories (mounted behind requireAuth + requireRole(...ADMIN_ROLES)) */
export const adminCategoriesRouter = Router();

adminCategoriesRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ categories: await categories.listAdmin() });
  } catch (err) {
    next(err);
  }
});

adminCategoriesRouter.post('/', validate(createCategorySchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createCategorySchema>(res);
    res.status(201).json({ category: await categories.create(body) });
  } catch (err) {
    next(err);
  }
});

adminCategoriesRouter.get('/:id', validate(categoryParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof categoryParamsSchema>(res);
    res.json({ category: await categories.getAdmin(params.id) });
  } catch (err) {
    next(err);
  }
});

adminCategoriesRouter.patch('/:id', validate(updateCategorySchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateCategorySchema>(res);
    res.json({ category: await categories.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminCategoriesRouter.delete('/:id', validate(categoryParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof categoryParamsSchema>(res);
    await categories.remove(params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

/** Image upload or replacement: multipart, one file in field `image` (JPEG, PNG, WebP or AVIF, 5 MB max). */
adminCategoriesRouter.put(
  '/:id/image',
  singleImage,
  verifyImageContent,
  validate(categoryParamsSchema),
  async (req, res, next) => {
    try {
      const { params } = getInput<typeof categoryParamsSchema>(res);
      res.json({ category: await categories.setImage(params.id, req.file!.buffer) });
    } catch (err) {
      next(err);
    }
  },
);

adminCategoriesRouter.delete(
  '/:id/image',
  validate(categoryParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof categoryParamsSchema>(res);
      res.json({ category: await categories.removeImage(params.id) });
    } catch (err) {
      next(err);
    }
  },
);
