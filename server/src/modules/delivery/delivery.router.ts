import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { upsertRateSchema, wilayaParamsSchema } from './delivery.schemas.js';
import * as delivery from './delivery.service.js';

export const publicDeliveryRouter = Router();

publicDeliveryRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ rates: await delivery.listPublic() });
  } catch (err) {
    next(err);
  }
});

export const adminDeliveryRouter = Router();

adminDeliveryRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ wilayas: await delivery.listAdmin() });
  } catch (err) {
    next(err);
  }
});

adminDeliveryRouter.put('/:wilayaCode', validate(upsertRateSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof upsertRateSchema>(res);
    res.json({ rate: await delivery.upsert(params.wilayaCode, body) });
  } catch (err) {
    next(err);
  }
});

adminDeliveryRouter.delete(
  '/:wilayaCode',
  validate(wilayaParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof wilayaParamsSchema>(res);
      await delivery.remove(params.wilayaCode);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },
);
