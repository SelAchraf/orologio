import { Router } from 'express';
import * as settings from './settings.service.js';

export const publicSettingsRouter = Router();

publicSettingsRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ settings: await settings.getPublic() });
  } catch (err) {
    next(err);
  }
});
