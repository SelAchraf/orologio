import { normalizeAlgerianPhone } from '@/lib/phone';

/** Mirrors the server rule (D-041): 3–32 characters among a–z, 0–9, ".", "_" and "-". */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

/** Username as the server stores it: trimmed and lower-cased. */
export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export type AccountField = 'username' | 'phone' | 'email';
/** i18n keys (section `adminUsers`) of the client-side field errors. */
export type AccountFieldError = 'errUsernameInvalid' | 'errPhoneInvalid' | 'errEmailInvalid';

/** Loose email check; the server validates strictly. An empty value means "no email". */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks the fields present in `values` before sending, so the person sees the rule under the
 * field instead of a generic error. Absent fields are skipped (e.g. "Mon compte" has no username).
 */
export function validateAccountFields(
  values: Partial<Record<AccountField, string>>,
): Partial<Record<AccountField, AccountFieldError>> {
  const errors: Partial<Record<AccountField, AccountFieldError>> = {};
  if (values.username !== undefined && !USERNAME_PATTERN.test(normalizeUsername(values.username))) {
    errors.username = 'errUsernameInvalid';
  }
  if (values.phone !== undefined && normalizeAlgerianPhone(values.phone) === null) {
    errors.phone = 'errPhoneInvalid';
  }
  const email = values.email?.trim();
  if (email && !EMAIL.test(email)) errors.email = 'errEmailInvalid';
  return errors;
}

/** Field that a USERNAME_TAKEN / PHONE_TAKEN / EMAIL_TAKEN answer points at. */
export const TAKEN_FIELD: Record<string, AccountField> = {
  USERNAME_TAKEN: 'username',
  PHONE_TAKEN: 'phone',
  EMAIL_TAKEN: 'email',
};
