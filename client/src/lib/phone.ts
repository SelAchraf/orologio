/** Mirrors the server rule: Algerian mobile (0[5-7] + 8 digits) or landline (0[2-4] + 7 digits). */
export function normalizeAlgerianPhone(raw: string): string | null {
  let digits = raw.replace(/[\s.\-()]/g, '');
  if (digits.startsWith('+213')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('00213')) digits = `0${digits.slice(5)}`;
  if (!/^\d+$/.test(digits)) return null;
  return /^0[5-7]\d{8}$/.test(digits) || /^0[2-4]\d{7}$/.test(digits) ? digits : null;
}
