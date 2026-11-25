/** Mirrors the server rule: Algerian mobile (0[5-7] + 8 digits) or landline (0[2-4] + 7 digits). */
export function normalizeAlgerianPhone(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, '');
  if (digits.startsWith('+213')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('00213')) digits = `0${digits.slice(5)}`;
  if (!/^\d+$/.test(digits)) return null;
  return /^0[5-7]\d{8}$/.test(digits) || /^0[2-4]\d{7}$/.test(digits) ? digits : null;
}

/** Longest Algerian number in local form (mobile: 0 + 9 digits). */
export const PHONE_MAX_DIGITS = 10;

/**
 * Keeps digits only, at most {@link PHONE_MAX_DIGITS}. A pasted international number
 * (`+213…` / `00213…`) is first turned into the local form so it is not cut in the wrong place.
 */
export function sanitizePhone(raw: string): string {
  let v = raw.trim();
  if (v.startsWith('+213')) v = `0${v.slice(4)}`;
  else if (v.startsWith('00213')) v = `0${v.slice(5)}`;
  return v.replace(/\D/g, '').slice(0, PHONE_MAX_DIGITS);
}
