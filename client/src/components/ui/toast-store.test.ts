import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_TOASTS, TOAST_DURATION_MS, createToastStore } from './toast-store';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const titles = (store: ReturnType<typeof createToastStore>) =>
  store.getSnapshot().map((toast) => toast.title);

describe('toast store (D-050)', () => {
  it('shows a toast and notifies subscribers', () => {
    const store = createToastStore();
    const listener = vi.fn();
    store.subscribe(listener);
    const id = store.show({ title: 'Ajouté au panier', description: 'Presage — quantité : 2' });
    expect(store.getSnapshot()).toEqual([
      { id, title: 'Ajouté au panier', description: 'Presage — quantité : 2' },
    ]);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('dismisses itself after the duration', () => {
    const store = createToastStore();
    store.show({ title: 'A' });
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    expect(titles(store)).toEqual(['A']);
    vi.advanceTimersByTime(1);
    expect(titles(store)).toEqual([]);
  });

  it('closes on demand and cancels its timer', () => {
    const store = createToastStore();
    const listener = vi.fn();
    const id = store.show({ title: 'A' });
    store.subscribe(listener);
    store.dismiss(id);
    expect(titles(store)).toEqual([]);
    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('pauses while hovered or focused, then finishes the time it had left', () => {
    const store = createToastStore();
    store.show({ title: 'A' });
    vi.advanceTimersByTime(3000);
    store.pause();
    vi.advanceTimersByTime(60_000);
    expect(titles(store)).toEqual(['A']);
    store.resume();
    vi.advanceTimersByTime(999);
    expect(titles(store)).toEqual(['A']);
    vi.advanceTimersByTime(1);
    expect(titles(store)).toEqual([]);
  });

  it('does not start the countdown of a toast shown while paused until resumed', () => {
    const store = createToastStore();
    store.pause();
    store.show({ title: 'A' });
    vi.advanceTimersByTime(TOAST_DURATION_MS * 2);
    expect(titles(store)).toEqual(['A']);
    store.resume();
    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(titles(store)).toEqual([]);
  });

  it('stacks in order and drops the oldest beyond the limit', () => {
    const store = createToastStore();
    const shown = Array.from({ length: MAX_TOASTS + 1 }, (_, i) => `T${i}`);
    shown.forEach((title) => store.show({ title }));
    expect(titles(store)).toEqual(shown.slice(1));
  });
});
