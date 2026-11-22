import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { createFaqSchema, faqIdSchema, reorderFaqSchema, updateFaqSchema } from './faq.schemas.js';
import * as faq from './faq.service.js';

/** Admin FAQ questions (D-037). Public questions are served with the FAQ page (pages router). */
export const adminFaqRouter = Router();

adminFaqRouter.get('/', async (_req, res, next) => {
  try {
    res.json({ items: await faq.listAdmin() });
  } catch (err) {
    next(err);
  }
});

adminFaqRouter.post('/', validate(createFaqSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createFaqSchema>(res);
    res.status(201).json({ item: await faq.create(body) });
  } catch (err) {
    next(err);
  }
});

// Declared before /:id so "reorder" is never read as an id.
adminFaqRouter.put('/reorder', validate(reorderFaqSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof reorderFaqSchema>(res);
    res.json({ items: await faq.reorder(body.ids) });
  } catch (err) {
    next(err);
  }
});

adminFaqRouter.put('/:id', validate(updateFaqSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateFaqSchema>(res);
    res.json({ item: await faq.update(params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminFaqRouter.delete('/:id', validate(faqIdSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof faqIdSchema>(res);
    await faq.remove(params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
