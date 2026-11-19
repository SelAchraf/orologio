import { z } from 'zod';
import { StockMovementType } from '../../generated/prisma/client.js';
import { paginationQuery } from '../../lib/pagination.js';

export const listInventorySchema = {
  query: paginationQuery.extend({
    search: z.string().trim().min(1).max(100).optional(),
    lowStock: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    threshold: z.coerce.number().int().min(0).max(100_000).default(3),
    productId: z.string().min(1).optional(),
  }),
};

export const adjustStockSchema = {
  body: z
    .object({
      variantId: z.string().min(1),
      quantity: z
        .number()
        .int()
        .min(-1_000_000)
        .max(1_000_000)
        .refine((q) => q !== 0, 'Quantity must not be zero'),
      note: z.string().trim().min(1).max(500).optional(),
    })
    .strict(),
};

export const listMovementsSchema = {
  query: paginationQuery.extend({
    variantId: z.string().min(1).optional(),
    orderId: z.string().min(1).optional(),
    /** Case-insensitive match on SKU, variant and product names (FR/AR) and the note. */
    search: z.string().trim().min(1).max(100).optional(),
    type: z.enum(StockMovementType).optional(),
    /** Movements of one product's variants (link from the product editor). */
    productId: z.string().min(1).optional(),
  }),
};

export type ListInventoryQuery = z.output<typeof listInventorySchema.query>;
export type AdjustStockInput = z.output<typeof adjustStockSchema.body>;
export type ListMovementsQuery = z.output<typeof listMovementsSchema.query>;
