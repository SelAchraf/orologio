import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { useLocale } from '@/lib/i18n';
import { OG_LOCALE, pageSeo } from '@/lib/seo';

const SITE = 'OROLOGIO';
const DEFAULT_IMAGE = '/images/share-card.jpg';

export interface PageMetaOptions {
  /** Absolute or site-relative image for link previews; the share card otherwise. */
  image?: string | null;
  /** Open Graph type; `website` by default. */
  type?: 'website' | 'product';
}

/** Creates or updates one `<meta>` / `<link>` in the document head, marked as managed here. */
function headTag(
  tag: 'meta' | 'link',
  key: string,
  keyValue: string,
  attrs: Record<string, string>,
) {
  let el = document.head.querySelector<HTMLElement>(`${tag}[${key}="${keyValue}"][data-seo]`);
  if (!el) {
    el = document.head.querySelector<HTMLElement>(`${tag}[${key}="${keyValue}"]`);
    if (!el) {
      el = document.createElement(tag);
      el.setAttribute(key, keyValue);
      document.head.appendChild(el);
    }
    el.setAttribute('data-seo', '');
  }
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
}

/**
 * Sets the page's search and sharing metadata (D-046): title, description, canonical URL,
 * French/Arabic alternates, robots (noindex on private screens and filtered listings) and Open
 * Graph tags.
 */
export function usePageMeta(title: string, description?: string, options: PageMetaOptions = {}) {
  const { pathname, search } = useLocation();
  const { locale } = useLocale();
  const { image, type = 'website' } = options;

  useEffect(() => {
    const origin = window.location.origin;
    const fullTitle = title ? `${title} — ${SITE}` : SITE;
    const seo = pageSeo(origin, pathname, search);
    const imageUrl = new URL(image || DEFAULT_IMAGE, origin).href;

    document.title = fullTitle;
    headTag('meta', 'name', 'description', { content: description ?? '' });
    headTag('meta', 'name', 'robots', {
      content: seo.noindex ? 'noindex, follow' : 'index, follow',
    });
    headTag('link', 'rel', 'canonical', { href: seo.canonical });

    document.head
      .querySelectorAll('link[rel="alternate"][hreflang][data-seo]')
      .forEach((el) => el.remove());
    if (!seo.noindex) {
      for (const { hreflang, href } of seo.alternates) {
        const link = document.createElement('link');
        link.rel = 'alternate';
        link.hreflang = hreflang;
        link.href = href;
        link.setAttribute('data-seo', '');
        document.head.appendChild(link);
      }
    }

    const og: Record<string, string> = {
      'og:title': fullTitle,
      'og:description': description ?? '',
      'og:url': seo.canonical,
      'og:type': type,
      'og:image': imageUrl,
      'og:locale': OG_LOCALE[locale],
    };
    for (const [property, content] of Object.entries(og)) {
      headTag('meta', 'property', property, { content });
    }
    // The size is known only for the share card; other images are left for crawlers to measure.
    for (const [property, size] of [
      ['og:image:width', '1200'],
      ['og:image:height', '630'],
    ] as const) {
      if (image) document.head.querySelector(`meta[property="${property}"]`)?.remove();
      else headTag('meta', 'property', property, { content: size });
    }
  }, [title, description, pathname, search, locale, image, type]);
}
