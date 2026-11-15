import { useEffect } from 'react';

/** Sets document title and meta description for search engines. */
export function usePageMeta(title: string, description?: string) {
  useEffect(() => {
    document.title = title ? `${title} — OROLOGIO` : 'OROLOGIO';
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content = description ?? '';
  }, [title, description]);
}
