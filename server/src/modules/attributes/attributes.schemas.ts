import { z } from 'zod';
import { SLUG_PATTERN } from '../../lib/slug.js';

/**
 * Query keys the catalog already uses (API names and the storefront's URL names). Attribute slugs
 * double as filter keys (?movement=automatic), so an attribute may not take one of these slugs.
 */
export const RESERVED_FILTER_KEYS = new Set([
  'page',
  'pageSize',
  'search',
  'q',
  'category',
  'brand',
  'minPrice',
  'maxPrice',
  'min',
  'max',
  'inStock',
  'stock',
  'featured',
  'sort',
]);

const label = z.string().trim().min(1).max(80);
const sortOrder = z.number().int().min(0).max(10_000);
const attributeSlug = z
  .string()
  .regex(SLUG_PATTERN, 'Invalid slug')
  .max(60)
  .refine((s) => !RESERVED_FILTER_KEYS.has(s), 'This slug is reserved by the catalog filters');
const valueSlug = z.string().regex(SLUG_PATTERN, 'Invalid slug').max(60);

const attributeParams = z.object({ id: z.string().min(1) });
const valueParams = z.object({ id: z.string().min(1), valueId: z.string().min(1) });

export const createAttributeSchema = {
  body: z.object({
    name: label,
    nameAr: label,
    slug: attributeSlug.optional(),
    allowMultiple: z.boolean().default(false),
    sortOrder: sortOrder.default(0),
  }),
};

export const updateAttributeSchema = {
  params: attributeParams,
  body: z
    .object({
      name: label,
      nameAr: label,
      slug: attributeSlug,
      allowMultiple: z.boolean(),
      sortOrder,
    })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const attributeParamsSchema = { params: attributeParams };

export const createValueSchema = {
  params: attributeParams,
  body: z.object({
    label,
    labelAr: label,
    slug: valueSlug.optional(),
    sortOrder: sortOrder.default(0),
  }),
};

export const updateValueSchema = {
  params: valueParams,
  body: z
    .object({ label, labelAr: label, slug: valueSlug, sortOrder })
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const valueParamsSchema = { params: valueParams };

/** Attribute slug -> selected value slugs, e.g. { gender: ['men', 'unisex'] }. */
export type AttributeFilters = Record<string, string[]>;

const MAX_ATTRIBUTE_KEYS = 20;
const MAX_VALUES_PER_KEY = 30;

/**
 * Reads attribute filters from a raw query string object: every non-reserved key whose name is a
 * valid slug, with comma-separated (or repeated) value slugs. Values are lower-cased so the legacy
 * `?gender=MEN` keeps working. Malformed keys and values are dropped rather than rejected, like
 * unknown query parameters (utm_*, fbclid…); unknown attribute slugs are ignored by the service.
 */
export function parseAttributeFilters(raw: Record<string, unknown>): AttributeFilters {
  const filters: AttributeFilters = {};
  for (const [key, value] of Object.entries(raw)) {
    if (Object.keys(filters).length >= MAX_ATTRIBUTE_KEYS) break;
    if (RESERVED_FILTER_KEYS.has(key) || !SLUG_PATTERN.test(key)) continue;
    const parts = (Array.isArray(value) ? value : [value])
      .filter((v): v is string => typeof v === 'string')
      .flatMap((v) => v.split(','))
      .map((v) => v.trim().toLowerCase())
      .filter((v) => v.length <= 60 && SLUG_PATTERN.test(v));
    const unique = [...new Set(parts)].slice(0, MAX_VALUES_PER_KEY);
    if (unique.length) filters[key] = unique;
  }
  return filters;
}

export type CreateAttributeInput = z.output<typeof createAttributeSchema.body>;
export type UpdateAttributeInput = z.output<typeof updateAttributeSchema.body>;
export type CreateValueInput = z.output<typeof createValueSchema.body>;
export type UpdateValueInput = z.output<typeof updateValueSchema.body>;
