import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';

export const orderStatusSchema = z.enum([
  'PENDING',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);
export const orderSourceSchema = z.enum(['WEBSITE', 'BOUTIQUE']);

export const orderIdParams = z.object({ id: z.string().min(1) });
export const orderParamsSchema = { params: orderIdParams };

export const listOrdersSchema = {
  query: paginationQuery.extend({
    status: orderStatusSchema.optional(),
    source: orderSourceSchema.optional(),
    /** Matches order number, customer name, or phone. */
    search: z.string().trim().min(1).max(100).optional(),
    from: z.iso.datetime().optional(),
    to: z.iso.datetime().optional(),
  }),
};

export const updateOrderSchema = {
  params: orderIdParams,
  body: z.object({ internalNote: z.string().trim().max(1000).nullable() }).strict(),
};

export const changeStatusSchema = {
  params: orderIdParams,
  body: z
    .object({
      status: orderStatusSchema.exclude(['PENDING']),
      /** Required when cancelling; optional operational note otherwise. */
      note: z.string().trim().min(1).max(500).optional(),
    })
    .strict()
    .refine((b) => b.status !== 'CANCELLED' || Boolean(b.note), {
      path: ['note'],
      message: 'A cancellation reason is required',
    }),
};

export type OrderStatus = z.output<typeof orderStatusSchema>;
export type OrderSource = z.output<typeof orderSourceSchema>;
export type ListOrdersQuery = z.output<typeof listOrdersSchema.query>;
export type UpdateOrderInput = z.output<typeof updateOrderSchema.body>;
export type ChangeStatusInput = z.output<typeof changeStatusSchema.body>;
