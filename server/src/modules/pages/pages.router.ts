import { Router } from 'express';
import { z } from 'zod';
import { validate, getInput } from '../../middleware/validate.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';

export const PAGE_KEYS = ['ABOUT', 'FAQ', 'SHIPPING', 'RETURNS', 'PRIVACY', 'TERMS'] as const;
const pageKey = z.enum(PAGE_KEYS);
const pageKeySchema = { params: z.object({ key: pageKey }) };

const pageSelect = {
  key: true,
  titleAr: true,
  titleFr: true,
  contentAr: true,
  contentFr: true,
  isPublished: true,
  updatedAt: true,
} as const;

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

const upsertPageSchema = {
  params: z.object({ key: pageKey }),
  body: z
    .object({
      titleAr: z.string().trim().min(1).max(160),
      titleFr: z.string().trim().min(1).max(160),
      contentAr: z.string().trim().min(1).max(50_000),
      contentFr: z.string().trim().min(1).max(50_000),
      isPublished: z.boolean().default(false),
    })
    .strict(),
};

export const adminPagesRouter = Router();

/** All six page keys, with `page: null` where nothing has been written yet. */
adminPagesRouter.get('/', async (_req, res, next) => {
  try {
    const rows = await prisma.page.findMany({ select: pageSelect });
    const byKey = new Map(rows.map((r) => [r.key, r]));
    res.json({ pages: PAGE_KEYS.map((key) => ({ key, page: byKey.get(key) ?? null })) });
  } catch (err) {
    next(err);
  }
});

adminPagesRouter.put('/:key', validate(upsertPageSchema), async (_req, res, next) => {
  try {
    const { params, body } = getInput<typeof upsertPageSchema>(res);
    const page = await prisma.page.upsert({
      where: { key: params.key },
      create: { key: params.key, ...body },
      update: body,
      select: pageSelect,
    });
    res.json({ page });
  } catch (err) {
    next(err);
  }
});
