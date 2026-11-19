import { useEffect, useLayoutEffect, useRef } from 'react';
import { animate, useReducedMotionConfig, type AnimationPlaybackControls } from 'framer-motion';

/**
 * "Fall perspective" entrance for a list of items (D-032).
 *
 * The list is the 3D stage (`perspective: 1300px`). Each child carries `data-reveal-key` (a stable
 * id) and is what the IntersectionObserver watches; its first element child is what moves, so the
 * observer measures the item where it really sits, not its transformed box.
 *
 * - Fine pointer, 768px and up: an item starts when its top edge + 20px enters the viewport.
 *   Items revealed by the same observer callback form a batch, in DOM order; item k (from 1)
 *   waits 100ms × k, and the count restarts with every batch.
 * - Coarse pointer or under 768px: every item fades in 200ms after mount, no 3D, no trigger.
 * - Reduced motion (app MotionConfig): nothing moves.
 *
 * The hidden start state is written in a layout effect, so the markup itself is always visible
 * (no JS or no IntersectionObserver: items simply show). Each key plays once per mounted grid;
 * items that stay mounted when the list changes are never replayed.
 */

const FALL_FROM = 'translateZ(400px) translateY(300px) rotateX(-65deg)';
const FALL_TO = 'translateZ(0px) translateY(0px) rotateX(0deg)';
/** CSS `ease-in-out`. */
const EASE_IN_OUT = [0.42, 0, 0.58, 1] as const;
/** CSS `ease`. */
const EASE = [0.25, 0.1, 0.25, 1] as const;
const FALL_DURATION = 0.75;
const STAGGER = 0.1;
const FADE_DURATION = 0.4;
const FADE_DELAY = 0.2;
const SIMPLE_QUERY = '(max-width: 767px), (pointer: coarse)';

type Pending = { key: string; controls?: AnimationPlaybackControls };

function targetOf(item: HTMLElement) {
  return (item.firstElementChild as HTMLElement | null) ?? item;
}

function clear(el: HTMLElement) {
  el.style.removeProperty('opacity');
  el.style.removeProperty('transform');
  el.style.removeProperty('will-change');
}

/** Delay, in seconds, of the k-th item (k from 1) of a batch. */
export function batchDelay(k: number) {
  return STAGGER * k;
}

export function useStaggeredReveal<T extends HTMLElement>(keys: readonly string[]) {
  const listRef = useRef<T>(null);
  const reduced = useReducedMotionConfig();
  /** Keys that have started (or finished) their entrance: never replayed. */
  const shown = useRef(new Set<string>());
  /** Items hidden and waiting for, or running, their entrance. */
  const pending = useRef(new Map<HTMLElement, Pending>());
  const observer = useRef<IntersectionObserver | null>(null);
  const signature = keys.join('\n');

  const play = (
    item: HTMLElement,
    keyframes: Record<string, string[] | number[]>,
    options: object,
  ) => {
    const entry = pending.current.get(item);
    if (!entry) return;
    shown.current.add(entry.key);
    const el = targetOf(item);
    el.style.willChange = 'transform, opacity';
    const controls = animate(el, keyframes, options);
    entry.controls = controls;
    controls.then(() => {
      pending.current.delete(item);
      // Motion commits the final keyframe after this resolves; clear it a frame later so the
      // card is left with no inline style (no leftover transform, layer or stacking context).
      requestAnimationFrame(() => clear(el));
    });
  };

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    // Forget items that were removed before they played.
    for (const item of [...pending.current.keys()]) {
      if (!item.isConnected) {
        observer.current?.unobserve(item);
        pending.current.get(item)?.controls?.stop();
        pending.current.delete(item);
      }
    }

    const fresh = Array.from(list.children).filter(
      (c): c is HTMLElement =>
        c instanceof HTMLElement &&
        !!c.dataset.revealKey &&
        !pending.current.has(c) &&
        !shown.current.has(c.dataset.revealKey),
    );
    if (fresh.length === 0) return;
    if (reduced) {
      for (const item of fresh) shown.current.add(item.dataset.revealKey!);
      return;
    }

    const simple = window.matchMedia(SIMPLE_QUERY).matches;
    if (!simple && typeof IntersectionObserver === 'undefined') return;

    for (const item of fresh) {
      pending.current.set(item, { key: item.dataset.revealKey! });
      const el = targetOf(item);
      el.style.opacity = '0';
      if (!simple) el.style.transform = FALL_FROM;
    }

    if (simple) {
      for (const item of fresh) {
        play(item, { opacity: [0, 1] }, { duration: FADE_DURATION, ease: EASE, delay: FADE_DELAY });
      }
      return;
    }

    observer.current ??= new IntersectionObserver(
      (entries) => {
        const batch = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
          );
        batch.forEach((item, i) => {
          observer.current?.unobserve(item);
          play(
            item,
            { opacity: [0, 1], transform: [FALL_FROM, FALL_TO] },
            { duration: FALL_DURATION, ease: EASE_IN_OUT, delay: batchDelay(i + 1) },
          );
        });
      },
      { rootMargin: '0px 0px -20px 0px', threshold: 0 },
    );
    for (const item of fresh) observer.current.observe(item);
    // The signature stands for the list of mounted items; `play` only reads refs.
  }, [signature, reduced]);

  // On unmount (and React's dev double-mount), stop everything and show whatever was waiting,
  // so the next mount starts from a clean slate and nothing is left hidden.
  useEffect(() => {
    const waiting = pending.current;
    const seen = shown.current;
    return () => {
      observer.current?.disconnect();
      observer.current = null;
      for (const [item, { key, controls }] of waiting) {
        controls?.stop();
        clear(targetOf(item));
        seen.delete(key);
      }
      waiting.clear();
    };
  }, []);

  return listRef;
}
