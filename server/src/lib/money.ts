import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

/**
 * DZD amount with at most 2 decimals, accepted as number or numeric string, normalized to a string
 * so it can be handed to Prisma Decimal without floating-point loss. Prices are serialized as strings.
 */
export const moneySchema = z
  .union([z.number().finite().nonnegative(), z.string().trim()])
  .transform((v) => (typeof v === 'number' ? v.toString() : v))
  .pipe(
    z
      .string()
      .regex(
        /^\d{1,10}(?:\.\d{1,2})?$/,
        'Amount must be a non-negative number with at most 2 decimals',
      ),
  );

export type Money = Prisma.Decimal;

export function decimal(value: string | number | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value);
}
