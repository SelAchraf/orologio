import { toPlainText } from './content';

export interface LocalizedFaq {
  id: string;
  question: string;
  answer: string;
}

/** Lower case, accents and Arabic diacritics removed, common Arabic letter variants unified. */
export function normalizeSearch(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ـ/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Questions whose question or answer (plain text) contains every word of the query. */
export function filterFaq(items: LocalizedFaq[], query: string) {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (!words.length) return items;
  return items.filter((item) => {
    const haystack = normalizeSearch(`${item.question} ${toPlainText(item.answer)}`);
    return words.every((w) => haystack.includes(w));
  });
}
