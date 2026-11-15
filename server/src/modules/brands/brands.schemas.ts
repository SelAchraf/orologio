import { z } from 'zod';
import { SLUG_PATTERN } from '../../lib/slug.js';

export const brandIdParams = z.object({ id: z.string().min(1) });

export const createBrandSchema = {
  body: z.object({
    name: z.string().trim().min(1).max(120),
    slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80).optional(),
    isActive: z.boolean().default(true),
  }),
};

export const updateBrandSchema = {
  params: brandIdParams,
  body: z
    .object({
      name: z.string().trim().min(1).max(120),
      slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80),
      isActive: z.boolean(),
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const brandParamsSchema = { params: brandIdParams };

export type CreateBrandInput = z.output<typeof createBrandSchema.body>;
export type UpdateBrandInput = z.output<typeof updateBrandSchema.body>;
