import { describe, expect, it } from 'vitest';
import { SLUG_PATTERN, slugify } from './slug.js';

describe('slugify', () => {
  it('strips accents and joins words with single hyphens', () => {
    expect(slugify('Montre de Plongée — Acier')).toBe('montre-de-plongee-acier');
    expect(slugify('  Réf. 47838-47 ')).toBe('ref-47838-47');
  });

  it('spells out French ligatures', () => {
    expect(slugify('Montre à cœur ouvert')).toBe('montre-a-coeur-ouvert');
    expect(slugify('Œuvre Ætna')).toBe('oeuvre-aetna');
  });

  it('returns an empty string when no Latin letters or digits remain', () => {
    expect(slugify('ساعة')).toBe('');
  });

  it('produces slugs that match SLUG_PATTERN', () => {
    expect(slugify('Chronographe noir & rouge (2026)')).toMatch(SLUG_PATTERN);
  });
});
