import { z } from 'zod';
import { normalizeAlgerianPhone } from '@/lib/phone';

// No `new Function` probe: the production Content-Security-Policy forbids eval (D-048), and the
// probe would log a violation on every checkout. Validation is the same, without the compiled path.
z.config({ jitless: true });

/** Issue messages are keys of the `checkout` dictionary section, translated where displayed. */
export const checkoutSchema = z.object({
  fullName: z.string().trim().min(2, 'nameRequired').max(120, 'nameRequired'),
  phone: z
    .string()
    .trim()
    .refine((v) => normalizeAlgerianPhone(v) !== null, 'phoneInvalid'),
  wilayaCode: z.coerce.number().int().min(1, 'wilayaRequired').max(69, 'wilayaRequired'),
  deliveryType: z.enum(['HOME', 'STOP_DESK']),
  commune: z.string().trim().min(2, 'communeRequired').max(120, 'communeRequired'),
  address: z.string().trim().min(5, 'addressRequired').max(500, 'addressRequired'),
  note: z.string().trim().max(500).optional(),
});

export type CheckoutValues = z.output<typeof checkoutSchema>;
export type CheckoutField = keyof CheckoutValues;
export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export function validateCheckout(raw: Record<string, FormDataEntryValue | null>) {
  const result = checkoutSchema.safeParse(raw);
  if (result.success) return { values: result.data, errors: {} as CheckoutErrors };
  const errors: CheckoutErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as CheckoutField | undefined;
    if (field && !errors[field]) errors[field] = issue.message;
  }
  return { values: null, errors };
}
