import { z } from 'zod';
import { normalizeAlgerianPhone } from '@/lib/phone';

// No `new Function` probe: the production Content-Security-Policy forbids eval (D-048), and the
// probe would log a violation on every checkout. Validation is the same, without the compiled path.
z.config({ jitless: true });

/** Issue messages are keys of the `checkout` dictionary section, translated where displayed. */
const common = {
  fullName: z.string().trim().min(2, 'nameRequired').max(120, 'nameRequired'),
  phone: z
    .string()
    .trim()
    .refine((v) => normalizeAlgerianPhone(v) !== null, 'phoneInvalid'),
  wilayaCode: z.coerce.number().int().min(1, 'wilayaRequired').max(69, 'wilayaRequired'),
  // A code from the commune list of the chosen wilaya (D-051); '' when none is picked.
  communeCode: z.coerce
    .number('communeRequired')
    .int('communeRequired')
    .positive('communeRequired'),
  note: z.string().trim().max(500).optional(),
};

/**
 * The address is asked for home delivery only, and is optional; a stop-desk order drops it (D-051).
 * A union on the delivery type reports every field's error in one pass.
 */
export const checkoutSchema = z.discriminatedUnion('deliveryType', [
  z.object({
    ...common,
    deliveryType: z.literal('HOME'),
    // A blank address is no address. The field's maxLength keeps it within the server's 500.
    address: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((v) => v || undefined),
  }),
  z.object({ ...common, deliveryType: z.literal('STOP_DESK') }),
]);

export type CheckoutValues = z.output<typeof checkoutSchema>;
export type CheckoutField = keyof typeof common | 'deliveryType' | 'address';
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

/**
 * `communeCodes`: the communes listed for the chosen wilaya. A code outside it (a stale value after
 * the wilaya changed, or a tampered form) is refused as if none were picked; the server checks too.
 */
export function validateCheckout(
  raw: Record<string, FormDataEntryValue | null>,
  communeCodes: ReadonlySet<number>,
) {
  const result = checkoutSchema.safeParse(raw);
  const errors: CheckoutErrors = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const field = issue.path[0] as CheckoutField | undefined;
      if (field && !errors[field]) errors[field] = issue.message;
    }
  } else if (!communeCodes.has(result.data.communeCode)) {
    errors.communeCode = 'communeRequired';
  }
  if (!result.success || errors.communeCode) return { values: null, errors };
  return { values: result.data, errors };
}
