import type { Locale } from '@/lib/i18n';
import type { AttributeRef, AttributeValueRef } from '@/types/catalog';

/** Attribute names and value labels are stored in French (`name`, `label`) and Arabic (`*Ar`). */
export const attributeName = (a: Pick<AttributeRef, 'name' | 'nameAr'>, locale: Locale) =>
  locale === 'ar' ? a.nameAr : a.name;

export const valueLabel = (v: Pick<AttributeValueRef, 'label' | 'labelAr'>, locale: Locale) =>
  locale === 'ar' ? v.labelAr : v.label;
