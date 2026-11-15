import { describe, expect, it } from 'vitest';
import { fr } from './fr';
import { ar } from './ar';
import { interpolate } from './index';
import { pick } from './locale';

describe('dictionaries', () => {
  it('have identical keys in French and Arabic', () => {
    for (const section of Object.keys(fr) as (keyof typeof fr)[]) {
      expect(Object.keys(ar[section]).sort()).toEqual(Object.keys(fr[section]).sort());
    }
  });

  it('have no empty strings', () => {
    for (const dict of [fr, ar]) {
      for (const section of Object.values(dict)) {
        for (const value of Object.values(section)) expect(String(value).trim()).not.toBe('');
      }
    }
  });
});

describe('interpolate', () => {
  it('replaces placeholders and leaves unknown ones visible', () => {
    expect(interpolate('{count} résultats', { count: 3 })).toBe('3 résultats');
    expect(interpolate('Page {page}', {})).toBe('Page {page}');
  });
});

describe('pick', () => {
  it('selects the localized field', () => {
    const obj = { nameFr: 'Montre', nameAr: 'ساعة' };
    expect(pick(obj, 'name', 'fr')).toBe('Montre');
    expect(pick(obj, 'name', 'ar')).toBe('ساعة');
  });
});
