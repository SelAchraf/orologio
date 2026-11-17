import { z } from 'zod';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable();

const optionalUrl = z
  .union([z.literal(''), z.url().max(300)])
  .transform((v) => (v === '' ? null : v))
  .nullable();

/** Only http(s) links: the value becomes a clickable href on the storefront. */
const optionalHttpUrl = z
  .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Use an http(s) link' }).max(500)])
  .transform((v) => (v === '' ? null : v))
  .nullable();

/** Public store values only — never secrets (D-021). */
export const updateSettingsSchema = {
  body: z
    .object({
      storeNameAr: z.string().trim().min(1).max(120),
      storeNameFr: z.string().trim().min(1).max(120),
      /** E.164, e.g. +213550123456 */
      whatsappNumber: z
        .union([
          z.literal(''),
          z
            .string()
            .trim()
            .regex(/^\+\d{8,15}$/, 'Use the +213… format'),
        ])
        .transform((v) => (v === '' ? null : v))
        .nullable(),
      contactPhone: optionalText(32),
      contactEmail: z
        .union([z.literal(''), z.email().max(200)])
        .transform((v) => (v === '' ? null : v))
        .nullable(),
      addressAr: optionalText(300),
      addressFr: optionalText(300),
      addressMapsUrl: optionalHttpUrl,
      instagramUrl: optionalUrl,
      facebookUrl: optionalUrl,
      tiktokUrl: optionalUrl,
    })
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export type UpdateSettingsInput = z.output<typeof updateSettingsSchema.body>;
