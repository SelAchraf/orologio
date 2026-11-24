import { z } from 'zod';
import { SLUG_PATTERN } from '../../lib/slug.js';
import { moneySchema } from '../../lib/money.js';
import { paginationQuery } from '../../lib/pagination.js';

const localizedName = z.string().trim().min(1).max(160);
const localizedText = z.string().trim().min(1).max(10_000);
const genderSchema = z.enum(['MEN', 'WOMEN', 'UNISEX']);
const skuSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9._-]+$/, 'SKU may contain letters, digits, dots, underscores and hyphens');

/** Raw scanner input; normalized and checked by the service (400 INVALID_BARCODE, D-043). */
export const rawBarcodeSchema = z.string().max(200);
export const MAX_BARCODES_PER_VARIANT = 20;

export const productIdParams = z.object({ id: z.string().min(1) });
export const variantParams = z.object({ id: z.string().min(1), variantId: z.string().min(1) });
export const productSlugParams = z.object({ slug: z.string().regex(SLUG_PATTERN) });

export const variantInput = z.object({
  sku: skuSchema,
  nameAr: localizedName,
  nameFr: localizedName,
  price: moneySchema,
  stockQuantity: z.number().int().min(0).max(1_000_000).default(0),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  /** Supplier barcodes (D-043); only on creation. Existing variants use the barcode endpoints. */
  barcodes: z.array(rawBarcodeSchema).max(MAX_BARCODES_PER_VARIANT).optional(),
});

export const createProductSchema = {
  body: z.object({
    nameAr: localizedName,
    nameFr: localizedName,
    slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80).optional(),
    descriptionAr: localizedText,
    descriptionFr: localizedText,
    gender: genderSchema.default('UNISEX'),
    brandId: z.string().min(1).nullable().default(null),
    categoryIds: z.array(z.string().min(1)).max(20).default([]),
    /** Attribute values (D-027); omitted means none, except the Gender value derived from `gender`. */
    attributeValueIds: z.array(z.string().min(1)).max(50).optional(),
    isFeatured: z.boolean().default(false),
    variants: z.array(variantInput).min(1, 'At least one variant is required').max(50),
  }),
};

export const updateProductSchema = {
  params: productIdParams,
  body: z
    .object({
      nameAr: localizedName,
      nameFr: localizedName,
      slug: z.string().regex(SLUG_PATTERN, 'Invalid slug').max(80),
      descriptionAr: localizedText,
      descriptionFr: localizedText,
      gender: genderSchema,
      brandId: z.string().min(1).nullable(),
      categoryIds: z.array(z.string().min(1)).max(20),
      /** Replaces the product's attribute values (D-027). */
      attributeValueIds: z.array(z.string().min(1)).max(50),
      isFeatured: z.boolean(),
      isPublished: z.boolean(),
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const productParamsSchema = { params: productIdParams };
export const productSlugSchema = { params: productSlugParams };

export const addVariantSchema = { params: productIdParams, body: variantInput };

/** Stock is not editable here; use inventory adjustments so every change is recorded. */
export const updateVariantSchema = {
  params: variantParams,
  body: variantInput
    .omit({ stockQuantity: true, barcodes: true })
    .strict()
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const variantParamsSchema = { params: variantParams };

export const addBarcodeSchema = {
  params: variantParams,
  body: z.object({ code: rawBarcodeSchema }).strict(),
};

export const barcodeParamsSchema = {
  params: variantParams.extend({ barcodeId: z.string().min(1) }),
};

export const adminListProductsSchema = {
  query: paginationQuery.extend({
    search: z.string().trim().min(1).max(100).optional(),
    isPublished: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    isFeatured: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    categoryId: z.string().min(1).optional(),
    brandId: z.string().min(1).optional(),
  }),
};

/**
 * Public catalog filters, shared by the product list and the attribute facet counts.
 * Attribute filters (?gender=men,unisex&movement=automatic) are not declared here: their keys are
 * attribute slugs, read separately with `parseAttributeFilters`. `gender` is one of them (D-027).
 */
const publicProductFilters = z.object({
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().regex(SLUG_PATTERN).optional(),
  brand: z.string().regex(SLUG_PATTERN).optional(),
  minPrice: moneySchema.optional(),
  maxPrice: moneySchema.optional(),
  inStock: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  featured: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});

export const publicProductFiltersSchema = { query: publicProductFilters };

export const publicListProductsSchema = {
  query: paginationQuery.extend(publicProductFilters.shape).extend({
    sort: z.enum(['newest', 'price_asc', 'price_desc', 'name_asc']).default('newest'),
  }),
};

export type VariantInput = z.output<typeof variantInput>;
export type CreateProductInput = z.output<typeof createProductSchema.body>;
export type UpdateProductInput = z.output<typeof updateProductSchema.body>;
export type UpdateVariantInput = z.output<typeof updateVariantSchema.body>;
export type AdminListProductsQuery = z.output<typeof adminListProductsSchema.query>;
export type PublicListProductsQuery = z.output<typeof publicListProductsSchema.query>;
export type PublicProductFilters = z.output<typeof publicProductFilters>;
