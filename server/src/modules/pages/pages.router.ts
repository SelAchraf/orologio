import { Router } from 'express';
import { z } from 'zod';
import { validate, getInput } from '../../middleware/validate.js';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { listPublic as listPublicFaq } from '../faq/faq.service.js';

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

/** Keys and titles of the published pages, in the fixed page order (links between pages). */
publicPagesRouter.get('/', async (_req, res, next) => {
  try {
    const rows = await prisma.page.findMany({
      where: { isPublished: true },
      select: { key: true, titleAr: true, titleFr: true },
    });
    const byKey = new Map(rows.map((r) => [r.key, r]));
    res.json({ pages: PAGE_KEYS.flatMap((key) => byKey.get(key) ?? []) });
  } catch (err) {
    next(err);
  }
});

/**
 * Published informational pages only (content supplied by the owner, D-021). The FAQ page also
 * carries its published questions (D-037); an unpublished FAQ page shows none.
 */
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
    if (page.key === 'FAQ') {
      res.json({ page, faq: await listPublicFaq() });
      return;
    }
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
      // Required except for FAQ, where the content is an optional intro above the questions.
      contentAr: z.string().trim().max(50_000).default(''),
      contentFr: z.string().trim().max(50_000).default(''),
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
    if (params.key !== 'FAQ' && (!body.contentFr || !body.contentAr)) {
      throw AppError.badRequest('Content is required in both languages', {
        fields: [!body.contentFr && 'contentFr', !body.contentAr && 'contentAr'].filter(Boolean),
      });
    }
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
