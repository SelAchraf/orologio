import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { publicProductFiltersSchema } from '../products/products.schemas.js';
import {
  attributeParamsSchema,
  createAttributeSchema,
  createValueSchema,
  parseAttributeFilters,
  updateAttributeSchema,
  updateValueSchema,
  valueParamsSchema,
} from './attributes.schemas.js';
import * as attributes from './attributes.service.js';

/**
 * Public: GET /attributes — every attribute and value with product counts for the catalog filter
 * given in the query (same parameters as GET /products, e.g. ?category=diver&gender=men).
 */
export const publicAttributesRouter = Router();

publicAttributesRouter.get('/', validate(publicProductFiltersSchema), async (req, res, next) => {
  try {
    const { query } = getInput<typeof publicProductFiltersSchema>(res);
    res.json({
      attributes: await attributes.listWithCounts(query, parseAttributeFilters(req.query)),
    });
  } catch (err) {
    next(err);
  }
});

/** Admin: /admin/attributes (mounted behind requireAuth + requireRole(...ADMIN_ROLES)) */
export const adminAttributesRouter = Router();

adminAttributesRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ attributes: await attributes.listAdmin() });
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.post('/', validate(createAttributeSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createAttributeSchema>(res);
    res.status(201).json({ attribute: await attributes.create(body) });
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.get('/:id', validate(attributeParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof attributeParamsSchema>(res);
    res.json({ attribute: await attributes.getAdmin(params.id) });
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.patch('/:id', validate(updateAttributeSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateAttributeSchema>(res);
    res.json({ attribute: await attributes.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.delete('/:id', validate(attributeParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof attributeParamsSchema>(res);
    await attributes.remove(params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.post('/:id/values', validate(createValueSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof createValueSchema>(res);
    res.status(201).json({ attribute: await attributes.addValue(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminAttributesRouter.patch(
  '/:id/values/:valueId',
  validate(updateValueSchema),
  async (_req, res, next) => {
    try {
      const { params, body } = getInput<typeof updateValueSchema>(res);
      res.json({ attribute: await attributes.updateValue(params.id, params.valueId, body) });
    } catch (err) {
      next(err);
    }
  },
);

adminAttributesRouter.delete(
  '/:id/values/:valueId',
  validate(valueParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof valueParamsSchema>(res);
      res.json({ attribute: await attributes.removeValue(params.id, params.valueId) });
    } catch (err) {
      next(err);
    }
  },
);
