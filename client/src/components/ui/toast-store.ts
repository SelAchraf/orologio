/** How long a toast stays on screen, not counting time spent paused (D-050). */
export const TOAST_DURATION_MS = 4000;
/** Older toasts are dropped beyond this many, so the stack never covers the page. */
export const MAX_TOASTS = 3;

export type ToastInput = {
  title: string;
  description?: string;
  /** An in-app link shown under the text, e.g. "Voir le panier". */
  action?: { label: string; to: string };
};

export type Toast = ToastInput & { id: number };

type Timer = { remaining: number; startedAt: number; handle?: ReturnType<typeof setTimeout> };

/**
 * The toast queue and its timers, kept outside React so the rules (auto-dismiss, pause, stack
 * limit) are unit-tested on their own. `pause` stops every countdown (pointer or keyboard focus
 * on the stack); `resume` restarts each with the time it had left.
 */
export function createToastStore(duration = TOAST_DURATION_MS) {
  let toasts: readonly Toast[] = [];
  let nextId = 1;
  let paused = false;
  const timers = new Map<number, Timer>();
  const listeners = new Set<() => void>();

  const emit = () => listeners.forEach((listener) => listener());

  function start(id: number) {
    const timer = timers.get(id);
    if (!timer || timer.handle !== undefined || paused) return;
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => dismiss(id), timer.remaining);
  }

  function stop(timer: Timer) {
    if (timer.handle === undefined) return;
    clearTimeout(timer.handle);
    timer.handle = undefined;
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
  }

  function dismiss(id: number) {
    const timer = timers.get(id);
    if (timer?.handle !== undefined) clearTimeout(timer.handle);
    timers.delete(id);
    const next = toasts.filter((toast) => toast.id !== id);
    if (next.length === toasts.length) return;
    toasts = next;
    emit();
  }

  function show(input: ToastInput) {
    const id = nextId++;
    toasts = [...toasts, { ...input, id }];
    timers.set(id, { remaining: duration, startedAt: 0 });
    start(id);
    while (toasts.length > MAX_TOASTS) {
      const oldest = toasts[0]!.id;
      timers.delete(oldest);
      toasts = toasts.slice(1);
    }
    emit();
    return id;
  }

  return {
    show,
    dismiss,
    pause() {
      if (paused) return;
      paused = true;
      timers.forEach(stop);
    },
    resume() {
      if (!paused) return;
      paused = false;
      timers.forEach((_, id) => start(id));
    },
    /** Clears every timer; used when the provider unmounts. */
    destroy() {
      timers.forEach((timer) => timer.handle !== undefined && clearTimeout(timer.handle));
      timers.clear();
      toasts = [];
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => toasts,
  };
}

export type ToastStore = ReturnType<typeof createToastStore>;
