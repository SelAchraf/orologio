import type { DashboardTrendDay, OrderSource } from '@/types/admin';

export type Channel = OrderSource | 'ALL';

/**
 * Change from `previous` to `current` in %, rounded to a whole number; null when there is nothing
 * to compare with (previous period at 0).
 */
export function percentChange(current: string | number, previous: string | number) {
  const now = Number(current);
  const before = Number(previous);
  if (!Number.isFinite(now) || !Number.isFinite(before) || before <= 0) return null;
  return Math.round(((now - before) / before) * 100);
}

/** How long something has waited, in whole hours or (from 48 h) whole days. */
export function waitingTime(iso: string | null, now: Date = new Date()) {
  if (!iso) return null;
  const ms = now.getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return null;
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  if (hours < 1) return { unit: 'lessThanHour' as const, count: 0 };
  if (hours < 48) return { unit: 'hours' as const, count: hours };
  return { unit: 'days' as const, count: Math.floor(hours / 24) };
}

/** A clean axis maximum (1, 2, 2.5 or 5 × 10ⁿ) at or above `value`; 1 for an empty chart. */
export function niceMax(value: number) {
  if (!(value > 0)) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= value) ?? 10;
  return step * power;
}

/** Revenue of one day for the selected channel(s). */
export function dayRevenue(day: DashboardTrendDay, channel: Channel) {
  const website = Number(day.WEBSITE.revenue);
  const boutique = Number(day.BOUTIQUE.revenue);
  if (channel === 'WEBSITE') return website;
  if (channel === 'BOUTIQUE') return boutique;
  return website + boutique;
}

/** Sales of one day for the selected channel(s). */
export function daySales(day: DashboardTrendDay, channel: Channel) {
  if (channel === 'ALL') return day.WEBSITE.sales + day.BOUTIQUE.sales;
  return day[channel].sales;
}
