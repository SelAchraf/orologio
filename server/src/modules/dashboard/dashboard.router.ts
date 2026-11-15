import { Router } from 'express';
import * as dashboard from './dashboard.service.js';

export const adminDashboardRouter = Router();

adminDashboardRouter.get('/', async (_req, res, next) => {
  try {
    res.json(await dashboard.summary());
  } catch (err) {
    next(err);
  }
});
