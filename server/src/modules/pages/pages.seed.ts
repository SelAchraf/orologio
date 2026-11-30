import { z } from 'zod';
import { prisma } from '../../lib/prisma.js';
import { FAQ_LIMITS } from '../faq/faq.schemas.js';
import { PAGE_KEYS } from './pages.router.js';

/** Text the owner still has to complete: "[À compléter : …]" or "[يُستكمل: …]" (D-037). */
export const PLACEHOLDER = /\[\s*(?:À|A) compléter|\[\s*يُ?ستكمل/i;
export const hasPlaceholder = (...texts: string[]) => texts.some((t) => PLACEHOLDER.test(t));

const text = (max: number) => z.string().trim().min(1).max(max);

export const pagesSeedSchema = z
  .object({
    pages: z.array(
      z
        .object({
          key: z.enum(PAGE_KEYS),
          titleFr: text(160),
          titleAr: text(160),
          contentFr: z.string().trim().max(50_000),
          contentAr: z.string().trim().max(50_000),
        })
        .strict(),
    ),
    faq: z
      .array(
        z
          .object({
            /** Fixed id, so a rerun can tell which draft questions already exist. */
            id: z.string().regex(/^faq-seed-[a-z0-9-]+$/),
            questionFr: text(FAQ_LIMITS.question),
            questionAr: text(FAQ_LIMITS.question),
            answerFr: text(FAQ_LIMITS.answer),
            answerAr: text(FAQ_LIMITS.answer),
          })
          .strict(),
      )
      .max(FAQ_LIMITS.items),
  })
  .strict()
  .refine((d) => new Set(d.pages.map((p) => p.key)).size === d.pages.length, 'Duplicate page keys')
  .refine((d) => new Set(d.faq.map((q) => q.id)).size === d.faq.length, 'Duplicate question ids');

export type PagesSeed = z.output<typeof pagesSeedSchema>;

/**
 * Creates the pages and FAQ questions that do not exist yet; never touches existing ones, so
 * content and publish status edited in the admin are kept. New pages are created published
 * (D-052). A question is created published unless it still contains a placeholder (it only shows
 * while the FAQ page is published).
 */
export async function seedPages(data: PagesSeed) {
  const result = { pagesCreated: 0, pagesKept: 0, faqCreated: 0, faqKept: 0 };

  for (const page of data.pages) {
    const exists = await prisma.page.findUnique({
      where: { key: page.key },
      select: { key: true },
    });
    if (exists) {
      result.pagesKept += 1;
      continue;
    }
    await prisma.page.create({ data: { ...page, isPublished: true } });
    result.pagesCreated += 1;
  }

  const last = await prisma.faqItem.findFirst({
    orderBy: { sortOrder: 'desc' },
    select: { sortOrder: true },
  });
  let sortOrder = (last?.sortOrder ?? -1) + 1;
  for (const item of data.faq) {
    const exists = await prisma.faqItem.findUnique({
      where: { id: item.id },
      select: { id: true },
    });
    if (exists) {
      result.faqKept += 1;
      continue;
    }
    const isPublished = !hasPlaceholder(
      item.questionFr,
      item.questionAr,
      item.answerFr,
      item.answerAr,
    );
    await prisma.faqItem.create({ data: { ...item, isPublished, sortOrder: sortOrder++ } });
    result.faqCreated += 1;
  }
  return result;
}
