import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { brandParamsSchema, createBrandSchema, updateBrandSchema } from './brands.schemas.js';
import * as brands from './brands.service.js';

export const publicBrandsRouter = Router();

publicBrandsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ brands: await brands.listPublic() });
  } catch (err) {
    next(err);
  }
});

export const adminBrandsRouter = Router();

adminBrandsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ brands: await brands.listAdmin() });
  } catch (err) {
    next(err);
  }
});

adminBrandsRouter.post('/', validate(createBrandSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createBrandSchema>(res);
    res.status(201).json({ brand: await brands.create(body) });
  } catch (err) {
    next(err);
  }
});

adminBrandsRouter.patch('/:id', validate(updateBrandSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateBrandSchema>(res);
    res.json({ brand: await brands.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminBrandsRouter.delete('/:id', validate(brandParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof brandParamsSchema>(res);
    await brands.remove(params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
