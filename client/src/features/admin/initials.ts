/**
 * Up to two initials for the account avatar: first letters of the first and last words of the name
 * ("Dev Admin" → "DA", "Nadia" → "N", "كريم البائع" → "كا"). Falls back to the username.
 */
export function initials(fullName: string, fallback = ''): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  const source = words.length ? words : [fallback.trim()].filter(Boolean);
  if (!source.length) return '?';
  const first = Array.from(source[0]!)[0] ?? '';
  const last = source.length > 1 ? (Array.from(source[source.length - 1]!)[0] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}
