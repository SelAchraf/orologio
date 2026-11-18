import { z } from 'zod';

const alt = z.string().trim().max(200);
/** Variant the image shows (D-029); null = shared by every variant. */
const variantId = z.cuid().nullable();
export const imageParams = z.object({ id: z.string().min(1), imageId: z.string().min(1) });

export const uploadImageSchema = {
  params: z.object({ id: z.string().min(1) }),
  // Multipart fields arrive as strings: an empty `variantId` means shared.
  body: z.object({
    altAr: alt.optional(),
    altFr: alt.optional(),
    variantId: z
      .union([z.literal(''), z.cuid()])
      .optional()
      .transform((v) => v || null),
  }),
};

export const updateImageSchema = {
  params: imageParams,
  body: z
    .object({
      altAr: alt.nullable(),
      altFr: alt.nullable(),
      sortOrder: z.number().int().min(0).max(10_000),
      variantId,
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const reorderImagesSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({ imageIds: z.array(z.string().min(1)).min(1).max(50) }),
};

export const imageParamsSchema = { params: imageParams };

export type UpdateImageInput = z.output<typeof updateImageSchema.body>;
