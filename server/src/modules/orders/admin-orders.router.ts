import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { currentUser } from '../../middleware/auth.js';
import {
  changeStatusSchema,
  createManualOrderSchema,
  listOrdersSchema,
  orderParamsSchema,
  updateOrderSchema,
} from './admin-orders.schemas.js';
import * as orders from './admin-orders.service.js';

export const adminOrdersRouter = Router();

adminOrdersRouter.get('/', validate(listOrdersSchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof listOrdersSchema>(res);
    res.json(await orders.list(query));
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.post('/', validate(createManualOrderSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createManualOrderSchema>(res);
    res.status(201).json({ order: await orders.createManual(body, currentUser(res).id) });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.get('/:id', validate(orderParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof orderParamsSchema>(res);
    res.json({ order: await orders.getDetail(params.id) });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.patch('/:id', validate(updateOrderSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateOrderSchema>(res);
    res.json({ order: await orders.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminOrdersRouter.patch('/:id/status', validate(changeStatusSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof changeStatusSchema>(res);
    res.json({ order: await orders.changeStatus(params.id, body, currentUser(res).id) });
  } catch (err) {
    next(err);
  }
});
