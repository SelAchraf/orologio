import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { currentUser } from '../../middleware/auth.js';
import {
  adjustStockSchema,
  listInventorySchema,
  listMovementsSchema,
} from './inventory.schemas.js';
import * as inventory from './inventory.service.js';

export const adminInventoryRouter = Router();

adminInventoryRouter.get('/', validate(listInventorySchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof listInventorySchema>(res);
    res.json(await inventory.list(query));
  } catch (err) {
    next(err);
  }
});

adminInventoryRouter.post('/adjustments', validate(adjustStockSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof adjustStockSchema>(res);
    res.status(201).json(await inventory.adjust(body, currentUser(res).id));
  } catch (err) {
    next(err);
  }
});

adminInventoryRouter.get('/movements', validate(listMovementsSchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof listMovementsSchema>(res);
    res.json(await inventory.listMovements(query));
  } catch (err) {
    next(err);
  }
});
