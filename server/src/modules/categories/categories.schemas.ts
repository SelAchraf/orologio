import { z } from 'zod';
import { SLUG_PATTERN } from '../../lib/slug.js';

const localizedName = z.string().trim().min(1).max(120);
const localizedText = z.string().trim().max(2000);

export const categoryIdParams = z.object({ id: z.string().min(1) });

export const createCategorySchema = {
  body: z.object({
    nameAr: localizedName,
    nameFr: localizedName,
    slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80).optional(),
    descriptionAr: localizedText.optional(),
    descriptionFr: localizedText.optional(),
    sortOrder: z.number().int().min(0).max(10_000).default(0),
    isActive: z.boolean().default(true),
  }),
};

export const updateCategorySchema = {
  params: categoryIdParams,
  body: z
    .object({
      nameAr: localizedName,
      nameFr: localizedName,
      slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80),
      descriptionAr: localizedText.nullable(),
      descriptionFr: localizedText.nullable(),
      sortOrder: z.number().int().min(0).max(10_000),
      isActive: z.boolean(),
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const categoryParamsSchema = { params: categoryIdParams };

export type CreateCategoryInput = z.output<typeof createCategorySchema.body>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema.body>;
