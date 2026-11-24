import { describe, expect, it } from 'vitest';
import { looksLikeBarcode, normalizeBarcode } from './barcode';

// Shared with server/src/lib/barcode.test.ts (D-043): keep both tables identical.
const CASES: [label: string, input: string, expected: string | { reason: string }][] = [
  ['EAN-13 as scanned', '4006381333931', '4006381333931'],
  ['EAN-8', '96385074', '96385074'],
  ['GTIN-14', '10012345678902', '10012345678902'],
  ['UPC-A is padded to EAN-13', '036000291452', '0036000291452'],
  ['QWERTY scanner on an AZERTY keyboard', `'àà-"_&"""ç"&`, '4006381333931'],
  ['AZERTY UPC-A', `à"-àààéç&'(é`, '0036000291452'],
  ['Arabic-Indic digits', '٤٠٠٦٣٨١٣٣٣٩٣١', '4006381333931'],
  ['Eastern Arabic-Indic digits, UPC-A', '۰۳۶۰۰۰۲۹۱۴۵۲', '0036000291452'],
  ['wrong check digit', '4006381333932', { reason: 'INVALID_CHECK_DIGIT' }],
  ['wrong UPC-A check digit', '036000291453', { reason: 'INVALID_CHECK_DIGIT' }],
  ['surrounding spaces and a CR/LF suffix', '  4006381333931\r\n', '4006381333931'],
  ['tab suffix and inner spaces', '4006 3813 3393 1\t', '4006381333931'],
  ['zero-width and bidi characters', '​‎4006381333931﻿', '4006381333931'],
  ['numeric code of an unsupported length', '1234567', { reason: 'INVALID_LENGTH' }],
  ['empty after cleanup', ' \t ', { reason: 'EMPTY' }],
  ['forbidden character', 'ABC#123', { reason: 'INVALID_CHARACTERS' }],
  ['accented letter', 'ÉTUI-01', { reason: 'INVALID_CHARACTERS' }],
  ['alphanumeric code too short', 'AB1', { reason: 'INVALID_LENGTH' }],
  ['alphanumeric code too long', 'A'.repeat(65), { reason: 'INVALID_LENGTH' }],
  ['alphanumeric code with - and _ is kept and uppercased', 'sup-12_ab', 'SUP-12_AB'],
  ['alphanumeric code with . / +', 'ref.10/2+x', 'REF.10/2+X'],
];

describe('normalizeBarcode', () => {
  it.each(CASES)('%s', (_label, input, expected) => {
    const result = normalizeBarcode(input);
    if (typeof expected === 'string') expect(result).toEqual({ ok: true, code: expected });
    else expect(result).toEqual({ ok: false, reason: expected.reason });
  });
});

describe('looksLikeBarcode (price guard)', () => {
  it.each([
    ['4006381333931', true],
    ['12345678', true],
    ['1234567', false],
    ['24500.50', false],
    ['24500', false],
    ['', false],
  ])('%s → %s', (value, expected) => {
    expect(looksLikeBarcode(value)).toBe(expected);
  });
});
