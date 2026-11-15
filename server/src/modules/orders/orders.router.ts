import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { orderRateLimit, quoteRateLimit } from '../../middleware/rate-limit.js';
import { createOrderSchema, quoteSchema } from './orders.schemas.js';
import * as orders from './orders.service.js';

export const publicOrdersRouter = Router();

/** Re-prices a cart (and optional delivery) without creating anything. */
publicOrdersRouter.post(
  '/quote',
  quoteRateLimit,
  validate(quoteSchema),
  async (_req, res, next) => {
    try {
      const { body } = getInput<typeof quoteSchema>(res);
      res.json({ quote: await orders.quote(body) });
    } catch (err) {
      next(err);
    }
  },
);

/** Website COD checkout. 201 on creation, 200 when the clientRequestId was already used. */
publicOrdersRouter.post(
  '/',
  orderRateLimit,
  validate(createOrderSchema),
  async (_req, res, next) => {
    try {
      const { body } = getInput<typeof createOrderSchema>(res);
      const { order, created } = await orders.createWebsiteOrder(body);
      res.status(created ? 201 : 200).json({ order });
    } catch (err) {
      next(err);
    }
  },
);
