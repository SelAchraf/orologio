import { z } from 'zod';

/** Limits shared with the admin form (D-037). */
export const FAQ_LIMITS = { question: 300, answer: 5000, items: 100 } as const;

const field = (max: number) => z.string().trim().max(max);

/**
 * One question. A published question needs both languages (question 1–300, answer 1–5000
 * characters). An unpublished one may be a draft, but needs a question in at least one language.
 */
export const faqItemBody = z
  .object({
    questionFr: field(FAQ_LIMITS.question).default(''),
    questionAr: field(FAQ_LIMITS.question).default(''),
    answerFr: field(FAQ_LIMITS.answer).default(''),
    answerAr: field(FAQ_LIMITS.answer).default(''),
    isPublished: z.boolean().default(true),
  })
  .strict()
  .superRefine((item, ctx) => {
    const required = item.isPublished
      ? (['questionFr', 'questionAr', 'answerFr', 'answerAr'] as const)
      : [];
    for (const key of required) {
      if (!item[key]) {
        ctx.addIssue({ code: 'custom', path: [key], message: 'Required for a published question' });
      }
    }
    if (!item.isPublished && !item.questionFr && !item.questionAr) {
      ctx.addIssue({ code: 'custom', path: ['questionFr'], message: 'A question is required' });
    }
  });

const idParams = z.object({ id: z.string().min(1).max(100) });

export const createFaqSchema = { body: faqItemBody };
export const updateFaqSchema = { params: idParams, body: faqItemBody };
export const faqIdSchema = { params: idParams };
export const reorderFaqSchema = {
  body: z.object({ ids: z.array(z.string().min(1).max(100)).max(FAQ_LIMITS.items) }).strict(),
};

export type FaqItemInput = z.output<typeof faqItemBody>;
