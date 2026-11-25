import { describe, expect, it } from 'vitest';
import type { DashboardTrendDay } from '@/types/admin';
import { dayRevenue, daySales, niceMax, percentChange, waitingTime } from './dashboard';

describe('dashboard helpers', () => {
  it('computes a rounded change and none without a base', () => {
    expect(percentChange('150', '100')).toBe(50);
    expect(percentChange('50', '100.00')).toBe(-50);
    expect(percentChange('10', '0')).toBeNull();
    expect(percentChange('10', 'x')).toBeNull();
  });

  it('describes a waiting time in hours, then days', () => {
    const now = new Date('2026-11-25T12:00:00Z');
    expect(waitingTime(null, now)).toBeNull();
    expect(waitingTime('2026-11-25T11:30:00Z', now)).toEqual({ unit: 'lessThanHour', count: 0 });
    expect(waitingTime('2026-11-25T07:00:00Z', now)).toEqual({ unit: 'hours', count: 5 });
    expect(waitingTime('2026-11-22T10:00:00Z', now)).toEqual({ unit: 'days', count: 3 });
  });

  it('rounds an axis maximum up to a clean number', () => {
    expect(niceMax(0)).toBe(1);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(180)).toBe(200);
    expect(niceMax(2300)).toBe(2500);
    expect(niceMax(41_000)).toBe(50_000);
    expect(niceMax(100_000)).toBe(100_000);
  });

  it('reads a day for one channel or both', () => {
    const day: DashboardTrendDay = {
      date: '2026-11-25',
      WEBSITE: { sales: 2, revenue: '10000' },
      BOUTIQUE: { sales: 1, revenue: '4500.50' },
    };
    expect(dayRevenue(day, 'ALL')).toBe(14500.5);
    expect(dayRevenue(day, 'BOUTIQUE')).toBe(4500.5);
    expect(daySales(day, 'ALL')).toBe(3);
    expect(daySales(day, 'WEBSITE')).toBe(2);
  });
});
