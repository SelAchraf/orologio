import { useState } from 'react';
import { useLocale, useT } from '@/lib/i18n';
import { formatPrice } from '@/lib/format';
import type { DashboardTrendDay, OrderSource } from '@/types/admin';
import { dayRevenue, daySales, niceMax, type Channel } from './dashboard';

/** Series colors follow the channel, never its rank: website forest, boutique champagne. */
const SERIES: { channel: OrderSource; fill: string }[] = [
  { channel: 'WEBSITE', fill: 'bg-forest' },
  { channel: 'BOUTIQUE', fill: 'bg-champagne' },
];

const dayFormat = (locale: string) =>
  new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : 'fr-DZ', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    numberingSystem: 'latn',
  });

/** `YYYY-MM-DD` read as a calendar day (UTC midnight), so the label never shifts by a day. */
const asDay = (date: string) => new Date(`${date}T00:00:00Z`);

/**
 * Delivered revenue per day over 30 days, as columns stacked by channel (website at the base).
 * Hovering a column fills the readout above the plot; the same figures are in a table for keyboard
 * and screen-reader users.
 */
export function SalesChart({ days, channel }: { days: DashboardTrendDay[]; channel: Channel }) {
  const { locale } = useLocale();
  const t = useT();
  const [active, setActive] = useState<number | null>(null);
  const series = SERIES.filter((s) => channel === 'ALL' || s.channel === channel);
  const fmt = dayFormat(locale);
  const compact = new Intl.NumberFormat(locale === 'ar' ? 'ar-DZ' : 'fr-DZ', {
    notation: 'compact',
    maximumFractionDigits: 1,
    numberingSystem: 'latn',
  });

  const totals = days.map((d) => dayRevenue(d, channel));
  const max = niceMax(Math.max(0, ...totals));
  const periodRevenue = totals.reduce((a, b) => a + b, 0);
  const periodSales = days.reduce((n, d) => n + daySales(d, channel), 0);
  const shown = active === null ? null : days[active];
  const empty = periodRevenue === 0;
  const ticks = [max, max / 2, 0];
  const labelled = new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]);

  return (
    <div className="border border-line bg-white p-5 sm:p-6">
      {/* Readout: the 30-day total, or the hovered day. */}
      <div className="flex min-h-14 flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div aria-live="polite">
          <p className="text-sm text-muted">
            {shown ? fmt.format(asDay(shown.date)) : t('adminDashboard', 'trendPeriod')}
          </p>
          <p className="mt-1 text-xl font-semibold text-forest tabular-nums">
            {formatPrice(shown ? dayRevenue(shown, channel) : periodRevenue, locale)}
            <span className="ms-2 text-sm font-normal text-muted">
              {t('adminDashboard', 'salesCount', {
                count: shown ? daySales(shown, channel) : periodSales,
              })}
            </span>
          </p>
        </div>
        {/* Legend: always shown for two series; text stays in text colors. */}
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-charcoal">
          {series.map((s) => (
            <li key={s.channel} className="flex items-center gap-2">
              <span className={`size-2.5 rounded-full ${s.fill}`} aria-hidden="true" />
              {t('source', s.channel)}
              {shown && series.length > 1 && (
                <span className="text-muted tabular-nums">
                  {formatPrice(shown[s.channel].revenue, locale)}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-5 flex gap-3" aria-hidden="true">
        {/* Y axis: clean round ticks, compact. */}
        <div className="flex h-44 w-10 shrink-0 flex-col justify-between text-end text-[11px] leading-none text-muted tabular-nums">
          {ticks.map((v) => (
            <span key={v} dir="ltr">
              {compact.format(v)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          {/* Hairline grid at the three ticks. */}
          <div className="pointer-events-none absolute inset-x-0 top-0 flex h-44 flex-col justify-between">
            {ticks.map((v) => (
              <span key={v} className="block h-px bg-line" />
            ))}
          </div>
          <div className="relative flex h-44 items-end" onMouseLeave={() => setActive(null)}>
            {days.map((d, i) => (
              <div
                key={d.date}
                className="group flex h-full flex-1 cursor-default items-end justify-center px-px"
                onMouseEnter={() => setActive(i)}
              >
                <div
                  className={`flex w-full max-w-6 flex-col-reverse gap-0.5 transition-opacity duration-150 motion-reduce:transition-none ${
                    active !== null && active !== i ? 'opacity-40' : ''
                  }`}
                  style={{ height: `${(totals[i] / max) * 100}%` }}
                >
                  {series.map((s, si) => {
                    const value = Number(d[s.channel].revenue);
                    if (value <= 0) return null;
                    // The last drawn segment with a value gets the rounded data end.
                    const isTop = series
                      .slice(si + 1)
                      .every((n) => Number(d[n.channel].revenue) <= 0);
                    return (
                      <span
                        key={s.channel}
                        className={`block min-h-0.5 ${s.fill} ${isTop ? 'rounded-t' : ''}`}
                        style={{ flexGrow: value, flexBasis: 0 }}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
            {empty && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">
                {t('adminDashboard', 'trendEmpty')}
              </p>
            )}
          </div>
          <div className="mt-2 flex text-[11px] text-muted">
            {days.map((d, i) => (
              <span key={d.date} className="flex-1 text-center whitespace-nowrap">
                {labelled.has(i) ? fmt.format(asDay(d.date)) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted hover:text-forest">
          {t('adminDashboard', 'trendTable')}
        </summary>
        <div className="mt-3 max-h-72 overflow-y-auto border border-line">
          <table className="w-full text-start text-sm">
            <thead className="sticky top-0 bg-ivory text-xs text-muted">
              <tr>
                <th className="px-3 py-2 text-start font-medium">{t('adminOrders', 'date')}</th>
                {series.map((s) => (
                  <th key={s.channel} className="px-3 py-2 text-end font-medium">
                    {t('source', s.channel)}
                  </th>
                ))}
                {series.length > 1 && (
                  <th className="px-3 py-2 text-end font-medium">{t('adminOrders', 'total')}</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...days].reverse().map((d) => (
                <tr key={d.date}>
                  <td className="px-3 py-2">{fmt.format(asDay(d.date))}</td>
                  {series.map((s) => (
                    <td key={s.channel} className="px-3 py-2 text-end tabular-nums">
                      {formatPrice(d[s.channel].revenue, locale)}
                    </td>
                  ))}
                  {series.length > 1 && (
                    <td className="px-3 py-2 text-end font-medium tabular-nums">
                      {formatPrice(dayRevenue(d, 'ALL'), locale)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
