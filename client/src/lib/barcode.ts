/**
 * Barcode normalization (D-043). Mirror of `server/src/lib/barcode.ts`, which is authoritative;
 * both test files share the same table of cases.
 */

export type BarcodeRejection =
  'EMPTY' | 'INVALID_LENGTH' | 'INVALID_CHECK_DIGIT' | 'INVALID_CHARACTERS';
export type BarcodeResult = { ok: true; code: string } | { ok: false; reason: BarcodeRejection };

/** Whitespace plus control and format characters (zero-width spaces, BOM, bidi marks…). */
const INVISIBLE = /[\s\p{Cc}\p{Cf}]/gu;
/** What a QWERTY scanner types on an AZERTY keyboard for the digits 1…0. */
const AZERTY_DIGITS: Record<string, string> = {
  '&': '1',
  é: '2',
  '"': '3',
  "'": '4',
  '(': '5',
  '-': '6',
  è: '7',
  _: '8',
  ç: '9',
  à: '0',
};
const AZERTY_ONLY = /^[&é"'(\-è_çà0-9]+$/u;
const ARABIC_DIGITS = /[٠-٩۰-۹]/g;
const NUMERIC_LENGTHS = new Set([8, 13, 14]);
const ALPHANUMERIC = /^[A-Z0-9._\-/+]{4,64}$/;
const ALPHANUMERIC_CHARS = /^[A-Z0-9._\-/+]+$/;

/** GS1 check digit (EAN-8, EAN-13, GTIN-14): weights 3,1,3… from the right, excluding the check. */
function hasValidCheckDigit(digits: string) {
  let sum = 0;
  for (let i = digits.length - 2, weight = 3; i >= 0; i--, weight = 4 - weight) {
    sum += Number(digits[i]) * weight;
  }
  return (10 - (sum % 10)) % 10 === Number(digits[digits.length - 1]);
}

export function normalizeBarcode(raw: string): BarcodeResult {
  let code = raw.trim().replace(INVISIBLE, '');
  if (AZERTY_ONLY.test(code)) code = code.replace(/[^0-9]/g, (c) => AZERTY_DIGITS[c] ?? c);
  code = code.replace(ARABIC_DIGITS, (c) => String(c.charCodeAt(0) & 0xf));
  code = code.toUpperCase();
  if (!code) return { ok: false, reason: 'EMPTY' };

  if (/^[0-9]+$/.test(code)) {
    if (code.length === 12) code = `0${code}`;
    if (!NUMERIC_LENGTHS.has(code.length)) return { ok: false, reason: 'INVALID_LENGTH' };
    if (!hasValidCheckDigit(code)) return { ok: false, reason: 'INVALID_CHECK_DIGIT' };
    return { ok: true, code };
  }
  if (!ALPHANUMERIC_CHARS.test(code)) return { ok: false, reason: 'INVALID_CHARACTERS' };
  if (!ALPHANUMERIC.test(code)) return { ok: false, reason: 'INVALID_LENGTH' };
  return { ok: true, code };
}

/** A price of 8 or more digits without a separator is almost certainly a scan in the wrong field. */
export function looksLikeBarcode(value: string) {
  return /^[0-9]{8,}$/.test(value.trim());
}
