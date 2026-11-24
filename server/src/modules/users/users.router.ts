import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { currentUser } from '../../middleware/auth.js';
import {
  createUserSchema,
  listUsersSchema,
  resetPasswordSchema,
  updateUserSchema,
  userParamsSchema,
} from './users.schemas.js';
import * as users from './users.service.js';

/**
 * Staff accounts (D-040). Mounted at /admin/users behind requireRole(...ADMIN_ROLES); which
 * accounts each role may change is decided in the service (users.permissions.ts, D-042).
 */
export const adminUsersRouter = Router();

adminUsersRouter.get('/', validate(listUsersSchema), async (_req, res, next) => {
  try {
    const { query } = getInput<typeof listUsersSchema>(res);
    res.json(await users.list(currentUser(res), query));
  } catch (err) {
    next(err);
  }
});

adminUsersRouter.get('/:id', validate(userParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof userParamsSchema>(res);
    res.json({ user: await users.get(currentUser(res), params.id) });
  } catch (err) {
    next(err);
  }
});

adminUsersRouter.post('/', validate(createUserSchema), async (_req, res, next) => {
  try {
    const { body } = getInput<typeof createUserSchema>(res);
    res.status(201).json({ user: await users.create(currentUser(res).id, body) });
  } catch (err) {
    next(err);
  }
});

adminUsersRouter.patch('/:id', validate(updateUserSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof updateUserSchema>(res);
    res.json({ user: await users.update(currentUser(res).id, params.id, body) });
  } catch (err) {
    next(err);
  }
});

adminUsersRouter.post('/:id/password', validate(resetPasswordSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof resetPasswordSchema>(res);
    res.json({ user: await users.resetPassword(currentUser(res).id, params.id, body.password) });
  } catch (err) {
    next(err);
  }
});

adminUsersRouter.delete('/:id', validate(userParamsSchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof userParamsSchema>(res);
    await users.remove(currentUser(res).id, params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
