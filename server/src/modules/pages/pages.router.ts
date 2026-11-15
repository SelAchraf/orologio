import { Router } from 'express';
import { z } from 'zod';
import { validate, getInput } from '../../middleware/validate.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

const pageKeySchema = {
  params: z.object({ key: z.enum(['ABOUT', 'FAQ', 'SHIPPING', 'RETURNS', 'PRIVACY', 'TERMS']) }),
};

export const publicPagesRouter = Router();

/** Published informational pages only (content supplied by the owner, D-021). */
publicPagesRouter.get('/:key', validate(pageKeySchema), async (_req, res, next) => {
  try {
    const { params } = getInput<typeof pageKeySchema>(res);
    const page = await prisma.page.findFirst({
      where: { key: params.key, isPublished: true },
      select: {
        key: true,
        titleAr: true,
        titleFr: true,
        contentAr: true,
        contentFr: true,
        updatedAt: true,
      },
    });
    if (!page) throw AppError.notFound('Page not found');
    res.json({ page });
  } catch (err) {
    next(err);
  }
});
