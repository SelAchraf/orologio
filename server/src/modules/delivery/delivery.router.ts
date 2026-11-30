import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { upsertRateSchema, wilayaParamsSchema } from './delivery.schemas.js';
import * as delivery from './delivery.service.js';
import { communesOf } from '../../lib/communes.js';

export const publicDeliveryRouter = Router();

publicDeliveryRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ rates: await delivery.listPublic() });
  } catch (err) {
    next(err);
  }
});

/**
 * The communes of one wilaya for the checkout list (D-051). Static reference data, so the browser
 * and any proxy may keep it for a day. Names in both languages; the client sorts them per language.
 */
publicDeliveryRouter.get('/:wilayaCode/communes', validate(wilayaParamsSchema), (_req, res) => {
  const { params } = getInput<typeof wilayaParamsSchema>(res);
  res.set('Cache-Control', 'public, max-age=86400').json({
    communes: communesOf(params.wilayaCode).map(({ code, nameFr, nameAr }) => ({
      code,
      nameFr,
      nameAr,
    })),
  });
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
