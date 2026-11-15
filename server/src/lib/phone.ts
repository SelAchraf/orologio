/**
 * Algerian phone numbers. Accepts local (0X…), international (+213 / 00213) forms with spaces,
 * dots or dashes, and normalizes to the local form:
 * - mobile: 0[5-7] + 8 digits (10 digits)
 * - landline: 0[2-4] + 7 digits (9 digits)
 */
const MOBILE = /^0[5-7]\d{8}$/;
const LANDLINE = /^0[2-4]\d{7}$/;

export function normalizeAlgerianPhone(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, '');
  if (digits.startsWith('+213')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('00213')) digits = `0${digits.slice(5)}`;
  if (!/^\d+$/.test(digits)) return null;
  return MOBILE.test(digits) || LANDLINE.test(digits) ? digits : null;
}
