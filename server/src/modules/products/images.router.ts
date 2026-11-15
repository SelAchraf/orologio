import { Router } from 'express';
import { validate, getInput } from '../../middleware/validate.js';
import { singleImage, verifyImageContent } from '../../middleware/upload.js';
import {
  imageParamsSchema,
  reorderImagesSchema,
  updateImageSchema,
  uploadImageSchema,
} from './images.schemas.js';
import * as images from './images.service.js';

/** Mounted at /admin/products/:id/images */
export const adminProductImagesRouter = Router({ mergeParams: true });

adminProductImagesRouter.post(
  '/',
  singleImage,
  verifyImageContent,
  validate(uploadImageSchema),
  async (req, res, next) => {
    try {
      const { params, body } = getInput<typeof uploadImageSchema>(res);
      res.status(201).json({ product: await images.upload(params.id, req.file!.buffer, body) });
    } catch (err) {
      next(err);
    }
  },
);

adminProductImagesRouter.post(
  '/reorder',
  validate(reorderImagesSchema),
  async (_req, res, next) => {
    try {
      const { params, body } = getInput<typeof reorderImagesSchema>(res);
      res.json({ product: await images.reorder(params.id, body.imageIds) });
    } catch (err) {
      next(err);
    }
  },
);

adminProductImagesRouter.patch(
  '/:imageId',
  validate(updateImageSchema),
  async (_req, res, next) => {
    try {
      const { params, body } = getInput<typeof updateImageSchema>(res);
      res.json({ product: await images.update(params.id, params.imageId, body) });
    } catch (err) {
      next(err);
    }
  },
);

adminProductImagesRouter.delete(
  '/:imageId',
  validate(imageParamsSchema),
  async (_req, res, next) => {
    try {
      const { params } = getInput<typeof imageParamsSchema>(res);
      res.json({ product: await images.remove(params.id, params.imageId) });
    } catch (err) {
      next(err);
    }
  },
);
