import { z } from 'zod';
import { moneySchema } from '../../lib/money.js';
import { WILAYA_COUNT } from '../../lib/wilayas.js';

export const wilayaCodeSchema = z.coerce.number().int().min(1).max(WILAYA_COUNT);
export const deliveryTypeSchema = z.enum(['HOME', 'STOP_DESK']);

export const wilayaParams = z.object({ wilayaCode: wilayaCodeSchema });

/** Admin upsert of one wilaya's rate. Names come from the reference list, never from the request. */
export const upsertRateSchema = {
  params: wilayaParams,
  body: z
    .object({
      homeFee: moneySchema,
      stopDeskFee: moneySchema.nullable().default(null),
      isActive: z.boolean().default(true),
    })
    .strict(),
};

export const wilayaParamsSchema = { params: wilayaParams };

export type UpsertRateInput = z.output<typeof upsertRateSchema.body>;
export type DeliveryType = z.output<typeof deliveryTypeSchema>;
