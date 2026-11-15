import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { updateSettingsSchema } from './settings.schemas.js';
import * as settings from './settings.service.js';

export const publicSettingsRouter = Router();

publicSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ settings: await settings.getPublic() });
  } catch (err) {
    next(err);
  }
});

export const adminSettingsRouter = Router();

adminSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ settings: await settings.getAdmin() });
  } catch (err) {
    next(err);
  }
});

adminSettingsRouter.put('/', validate(updateSettingsSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof updateSettingsSchema>(res);
    res.json({ settings: await settings.update(body) });
  } catch (err) {
    next(err);
  }
});
