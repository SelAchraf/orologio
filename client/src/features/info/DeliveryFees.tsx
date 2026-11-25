import { useId, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import type { DeliveryRate } from '@/types/order';
import { normalizeSearch } from './faqSearch';

export const FEES_SECTION_ID = 'frais-livraison';

/**
 * Indicative delivery fees per wilaya on the Shipping page (D-037), from the public delivery
 * endpoint (active wilayas only). `rates` is null when the endpoint could not be reached.
 */
export function DeliveryFees({ rates }: { rates: DeliveryRate[] | null }) {
  const { locale } = useLocale();
  const t = useT();
  const searchId = useId();
  const [query, setQuery] = useState('');

  const sorted = useMemo(
    () => [...(rates ?? [])].sort((a, b) => a.wilayaCode - b.wilayaCode),
    [rates],
  );
  const shown = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return sorted;
    return sorted.filter(
      (r) =>
        normalizeSearch(`${r.nameFr} ${r.nameAr}`).includes(q) ||
        String(r.wilayaCode).padStart(2, '0').startsWith(q),
    );
  }, [sorted, query]);

  return (
    <section className="mt-16" aria-labelledby={FEES_SECTION_ID}>
      <h2
        id={FEES_SECTION_ID}
        className="scroll-mt-28 font-display text-3xl leading-tight text-forest sm:text-[2.125rem]"
      >
        {t('info', 'feesTitle')}
      </h2>
      <p className="mt-2 text-sm text-muted">{t('info', 'feesNote')}</p>

      {rates === null ? (
        <p className="mt-6 text-muted">{t('info', 'feesUnavailable')}</p>
      ) : (
        <>
          <div className="relative mt-6">
            <label htmlFor={searchId} className="sr-only">
              {t('info', 'feesSearch')}
            </label>
            <Search
              className="pointer-events-none absolute inset-s-4 top-1/2 size-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder={t('info', 'feesSearch')}
              autoComplete="off"
              className="h-12 w-full border border-line bg-white ps-11 pe-4 text-base text-charcoal placeholder:text-muted focus-visible:border-forest"
            />
          </div>
          <p className="mt-3 text-xs text-muted" aria-live="polite">
            {t('info', 'feesCount', { count: shown.length })}
          </p>
          {shown.length === 0 ? (
            <p className="mt-4 border border-dashed border-line px-6 py-8 text-center text-charcoal">
              {t('info', 'feesNoResults', { query: query.trim() })}
            </p>
          ) : (
            // Scrolls on its own: focusable so keyboard users can scroll it, named for screen readers.
            <div
              tabIndex={0}
              role="region"
              aria-label={t('info', 'feesTable')}
              className="mt-3 max-h-[30rem] overflow-y-auto border border-line bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
            >
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-ivory text-xs tracking-wider text-muted uppercase">
                  <tr className="border-b border-line">
                    <th scope="col" className="px-4 py-3 text-start font-medium">
                      {t('info', 'feesWilaya')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end font-medium">
                      {t('info', 'feesHome')}
                    </th>
                    <th scope="col" className="px-4 py-3 text-end font-medium">
                      {t('info', 'feesStopDesk')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shown.map((r) => (
                    <tr key={r.wilayaCode}>
                      <th scope="row" className="px-4 py-3 text-start font-normal text-charcoal">
                        <span className="me-2 text-muted tabular-nums" dir="ltr">
                          {String(r.wilayaCode).padStart(2, '0')}
                        </span>
                        {pick(r, 'name', locale)}
                      </th>
                      <td className="px-4 py-3 text-end whitespace-nowrap text-forest tabular-nums">
                        {formatPrice(r.homeFee, locale)}
                      </td>
                      <td className="px-4 py-3 text-end whitespace-nowrap tabular-nums">
                        {r.stopDeskFee === null ? (
                          <span className="text-muted">{t('info', 'feesNone')}</span>
                        ) : (
                          <span className="text-forest">{formatPrice(r.stopDeskFee, locale)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
