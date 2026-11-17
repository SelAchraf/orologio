import { Link, useSearchParams } from 'react-router';
import { useT } from '@/lib/i18n';
import type { PageMeta } from '@/types/catalog';

export function Pagination({ meta }: { meta: PageMeta }) {
  const t = useT();
  const [params] = useSearchParams();
  if (meta.totalPages <= 1) return null;

  const link = (page: number) => {
    const next = new URLSearchParams(params);
    next.set('page', String(page));
    return `?${next.toString()}`;
  };
  const cls =
    'inline-flex min-h-11 items-center border border-line bg-white px-5 text-sm text-forest transition-colors hover:border-forest aria-disabled:pointer-events-none aria-disabled:opacity-40';

  return (
    <nav
      className="mt-16 flex items-center justify-center gap-4 border-t border-line pt-8"
      aria-label={t('catalog', 'pagination')}
    >
      <Link to={link(meta.page - 1)} aria-disabled={meta.page <= 1} className={cls} rel="prev">
        {t('catalog', 'previous')}
      </Link>
      <span className="text-sm text-muted">
        {t('catalog', 'page', { page: meta.page, total: meta.totalPages })}
      </span>
      <Link
        to={link(meta.page + 1)}
        aria-disabled={meta.page >= meta.totalPages}
        className={cls}
        rel="next"
      >
        {t('catalog', 'next')}
      </Link>
    </nav>
  );
}
