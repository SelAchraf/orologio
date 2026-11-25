import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { pick, useLocale, useT } from '@/lib/i18n';
import { paths } from '@/lib/paths';
import type { Category } from '@/types/catalog';
import { Container } from '@/components/ui/Container';
import { SiteImage } from '@/components/ui/SiteImage';
import { SectionHeading } from '@/components/ui/States';
import { PERSPECTIVE, place, ringRadius, TAU, wrap } from './ring-geometry';
import { responsiveImage } from '@/lib/image';

/**
 * Home "Collections": category cards on a slowly turning 3D ring (D-028).
 *
 * One requestAnimationFrame loop writes transform, opacity and (in three steps only) blur to each
 * card; React renders the cards once. The ring rests while off-screen or in a hidden tab. Hover or
 * keyboard focus eases the turn to a stop; dragging spins it with inertia, after which it eases
 * back to the slow turn. Fewer than three categories, or reduced motion, give a static row.
 */

/** Fewer cards than this do not make a ring. */
const MIN_RING = 3;
/** A full turn takes at least this many seconds, and about four seconds per card. */
const MIN_TURN_SECONDS = 30;
const SECONDS_PER_CARD = 4;
/** Easing rates (per second) towards the target speed, and towards a keyboard/button stop. */
const SPEED_EASE = 1.6;
const SNAP_EASE = 7;
/** Pointer travel (px) before a press becomes a drag rather than a click. */
const DRAG_THRESHOLD = 6;
const MAX_FLICK = 5;
/** Front-card tilt under the cursor (degrees). */
const TILT_X = 5;
const TILT_Y = 7;
/** Space kept between neighbouring cards (px), phones and from 640 px up. 0: front cards meet edge to edge without overlapping. */
const GAP_PHONE = 0;
const GAP = 0;

export function CollectionsRing({ categories }: { categories: Category[] }) {
  const reduce = useReducedMotion();
  const t = useT();
  const headingId = useId();
  if (categories.length === 0) return null;
  const ring = !reduce && categories.length >= MIN_RING;

  return (
    <section className="overflow-hidden bg-white text-forest" aria-labelledby={headingId}>
      <Container className="py-section">
        {ring ? (
          <Ring categories={categories} headingId={headingId} />
        ) : (
          <>
            <SectionHeading id={headingId} title={t('home', 'collections')} />
            <ul className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
              {categories.map((c) => (
                <li key={c.id} className="aspect-4/5 w-64 shrink-0 snap-start sm:w-72">
                  <CollectionCard category={c} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Container>
    </section>
  );
}

function CollectionCard({
  category,
  onMouseDown,
}: {
  category: Category;
  onMouseDown?: (e: MouseEvent) => void;
}) {
  const { locale } = useLocale();
  const t = useT();
  const name = pick(category, 'name', locale);
  const count = category.productCount;

  return (
    <Link
      to={paths.category(locale, category.slug)}
      draggable={false}
      onMouseDown={onMouseDown}
      className="group relative block size-full overflow-hidden bg-forest text-ivory shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)] outline-none focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-4 focus-visible:ring-offset-white"
    >
      {/* Skeleton under the picture until it has loaded. */}
      <span
        className="absolute inset-0 animate-pulse bg-forest motion-reduce:animate-none"
        aria-hidden="true"
      />
      {category.imageUrl ? (
        <img
          {...responsiveImage(category.imageUrl, '(min-width: 1024px) 304px, 256px', 640, 320)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={(e) => e.currentTarget.setAttribute('data-loaded', '')}
          className="absolute inset-0 size-full object-cover opacity-0 transition-[opacity,transform] duration-700 ease-out-soft group-hover:scale-[1.04] data-loaded:opacity-100 motion-reduce:transition-none"
        />
      ) : (
        <SiteImage
          name="collection-fallback"
          alt=""
          sizes="(min-width: 1024px) 304px, 256px"
          className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-out-soft group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      )}
      <span
        className="absolute inset-0 bg-linear-to-t from-forest-deep via-forest-deep/35 to-transparent"
        aria-hidden="true"
      />
      <span className="absolute inset-x-0 bottom-0 flex flex-col items-start gap-2 p-5 sm:p-6">
        <span className="font-display text-[1.75rem] leading-tight sm:text-3xl">{name}</span>
        <span className="text-xs tracking-[0.18em] text-champagne-soft uppercase tabular-nums">
          {t('home', count <= 1 ? 'collectionCountOne' : 'collectionCountMany', { count })}
        </span>
        <span className="mt-2 inline-flex min-h-10 items-center gap-2 border border-champagne/70 px-4 text-sm transition-colors duration-300 group-hover:border-champagne group-hover:bg-champagne group-hover:text-forest">
          {t('home', 'discover')}
          <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

interface Motion {
  angle: number;
  velocity: number;
  /** Angle the ring settles on after an arrow key or button; null while turning freely. */
  snapTo: number | null;
  hovering: boolean;
  focused: boolean;
  dragging: boolean;
  /** Set after a drag so the click that ends it does not open a collection. */
  swallowClick: boolean;
  radius: number;
  cardWidth: number;
  tilt: { x: number; y: number; tx: number; ty: number };
  front: number;
}

function Ring({ categories, headingId }: { categories: Category[]; headingId: string }) {
  const t = useT();
  const { locale } = useLocale();
  const hintId = useId();
  const count = categories.length;
  const step = TAU / count;
  const autoSpeed = TAU / Math.max(MIN_TURN_SECONDS, count * SECONDS_PER_CARD);
  // Screen positions are physical; in Arabic the ring runs the other way so "next" comes from the left.
  const dir = locale === 'ar' ? -1 : 1;

  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const tilts = useRef<(HTMLDivElement | null)[]>([]);
  const dims = useRef<(HTMLSpanElement | null)[]>([]);
  const blurLevel = useRef<number[]>([]);

  const m = useRef<Motion>({
    angle: 0,
    velocity: autoSpeed,
    snapTo: null,
    hovering: false,
    focused: false,
    dragging: false,
    swallowClick: false,
    radius: 300,
    cardWidth: 280,
    tilt: { x: 0, y: 0, tx: 0, ty: 0 },
    front: 0,
  });

  /** Writes every card's transform for the current angle. */
  const render = useCallback(() => {
    const s = m.current;
    let front = 0;
    let best = -1;
    for (let i = 0; i < count; i++) {
      const el = cards.current[i];
      if (!el) continue;
      const a = wrap(i * step - s.angle);
      const { depth, x, z, turn, scale } = place(a, s.radius, dir);
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${turn.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      el.style.opacity = (0.32 + 0.68 * depth ** 1.6).toFixed(3);
      el.style.zIndex = String(Math.round(depth * 1000));
      const dim = dims.current[i];
      if (dim) dim.style.opacity = ((1 - depth) * 0.55).toFixed(3);
      // Blur changes in three steps only, so the browser rarely repaints the filter.
      const level = depth > 0.93 ? 0 : depth > 0.62 ? 1 : 2;
      if (blurLevel.current[i] !== level) {
        blurLevel.current[i] = level;
        el.style.filter = level === 0 ? '' : `blur(${level === 1 ? 1 : 2.5}px)`;
        el.style.pointerEvents = level === 2 && depth < 0.3 ? 'none' : '';
      }
      if (depth > best) {
        best = depth;
        front = i;
      }
    }
    if (front !== s.front) {
      const previous = tilts.current[s.front];
      if (previous) previous.style.transform = '';
      s.front = front;
    }
    const tiltEl = tilts.current[front];
    if (tiltEl) {
      tiltEl.style.transform = `rotateX(${(-s.tilt.y * TILT_X).toFixed(2)}deg) rotateY(${(s.tilt.x * TILT_Y).toFixed(2)}deg)`;
    }
  }, [count, step, dir]);

  // The radius follows the card width (smaller on phones) so neighbouring cards keep a gap.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const measure = () => {
      const s = m.current;
      s.cardWidth = cards.current[0]?.offsetWidth ?? s.cardWidth;
      const gap = el.clientWidth < 640 ? GAP_PHONE : GAP;
      s.radius = ringRadius(count, s.cardWidth, gap);
      render();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [count, render]);

  // The loop runs only while the ring is on screen and the tab is visible.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    let frame = 0;
    let last = 0;
    let onScreen = false;

    const tick = (now: number) => {
      const s = m.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!s.dragging) {
        if (s.snapTo !== null) {
          s.velocity = 0;
          const diff = s.snapTo - s.angle;
          s.angle =
            Math.abs(diff) * s.radius < 0.25
              ? s.snapTo
              : s.angle + diff * (1 - Math.exp(-dt * SNAP_EASE));
        } else {
          const resting = s.hovering || s.focused;
          const target = resting ? 0 : autoSpeed;
          s.velocity += (target - s.velocity) * (1 - Math.exp(-dt * SPEED_EASE));
          // The ease never quite reaches zero; below this it is a stop, not a crawl.
          if (target === 0 && Math.abs(s.velocity) < autoSpeed * 0.02) s.velocity = 0;
          s.angle += s.velocity * dt;
        }
      }
      const k = 1 - Math.exp(-dt * 10);
      s.tilt.x += (s.tilt.tx - s.tilt.x) * k;
      s.tilt.y += (s.tilt.ty - s.tilt.y) * k;
      render();
      frame = requestAnimationFrame(tick);
    };
    const start = () => {
      if (frame || !onScreen || document.hidden) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const io = new IntersectionObserver(([entry]) => {
      onScreen = Boolean(entry?.isIntersecting);
      if (onScreen) start();
      else stop();
    });
    io.observe(el);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [autoSpeed, render]);

  /** Brings card `index` to the front and holds it there. */
  const bringToFront = (index: number) => {
    const s = m.current;
    s.snapTo = s.angle + wrap(index * step - s.angle);
  };

  /** Turns by `delta` cards from the current (or pending) stop. */
  const turnBy = (delta: number) => {
    const s = m.current;
    const base = s.snapTo ?? Math.round(s.angle / step) * step;
    s.snapTo = base + delta * step;
  };

  // Drag: the press becomes a drag only after a few pixels, so a plain click still opens the card.
  const press = useRef<{ x: number; lastX: number; lastT: number; id: number; v: number } | null>(
    null,
  );

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    press.current = { x: e.clientX, lastX: e.clientX, lastT: e.timeStamp, id: e.pointerId, v: 0 };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const s = m.current;
    if (e.pointerType === 'mouse' && !s.dragging) {
      const rect = e.currentTarget.getBoundingClientRect();
      const half = s.cardWidth / 2;
      s.tilt.tx = Math.max(-1, Math.min(1, (e.clientX - (rect.left + rect.width / 2)) / half));
      s.tilt.ty = Math.max(
        -1,
        Math.min(1, (e.clientY - (rect.top + rect.height / 2)) / (half * 1.25)),
      );
    }
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!s.dragging) {
      if (Math.abs(e.clientX - p.x) < DRAG_THRESHOLD) return;
      s.dragging = true;
      s.snapTo = null;
      s.tilt.tx = s.tilt.ty = 0;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const dx = e.clientX - p.lastX;
    const dt = Math.max(1, e.timeStamp - p.lastT) / 1000;
    const dAngle = -(dx / s.radius) * dir;
    s.angle += dAngle;
    // Smoothed release speed for the flick.
    p.v = p.v * 0.6 + (dAngle / dt) * 0.4;
    p.lastX = e.clientX;
    p.lastT = e.timeStamp;
  }

  function endPress(e: PointerEvent<HTMLDivElement>) {
    const s = m.current;
    const p = press.current;
    press.current = null;
    if (!p || !s.dragging) return;
    s.dragging = false;
    s.swallowClick = true;
    // A pause before release means no flick.
    const still = e.timeStamp - p.lastT > 80;
    s.velocity = still ? 0 : Math.max(-MAX_FLICK, Math.min(MAX_FLICK, p.v));
  }

  function onClickCapture(e: MouseEvent) {
    if (!m.current.swallowClick) return;
    m.current.swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    if (!(e.target instanceof HTMLAnchorElement)) return;
    e.preventDefault();
    const delta = (e.key === 'ArrowRight' ? 1 : -1) * dir;
    const next = (m.current.front + delta + count) % count;
    // Focusing the next card brings it to the front (onFocus below).
    cards.current[next]?.querySelector('a')?.focus({ preventScroll: true });
  }

  return (
    <>
      <SectionHeading
        id={headingId}
        title={t('home', 'collections')}
        action={
          <div className="flex items-center gap-2">
            <RingButton label={t('home', 'previousCollection')} onClick={() => turnBy(-1)}>
              <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            </RingButton>
            <RingButton label={t('home', 'nextCollection')} onClick={() => turnBy(1)}>
              <ArrowRight className="size-4 rtl:-scale-x-100" aria-hidden="true" />
            </RingButton>
          </div>
        }
      />
      <p id={hintId} className="sr-only">
        {t('home', 'collectionsHint')}
      </p>

      <div
        ref={stage}
        role="region"
        aria-roledescription={t('home', 'carousel')}
        aria-labelledby={headingId}
        aria-describedby={hintId}
        className="relative h-[calc(var(--ring-card)*1.25+3rem)] cursor-grab touch-pan-y select-none [--ring-card:clamp(13.5rem,24vw,19rem)] active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPress}
        onPointerCancel={endPress}
        onPointerEnter={(e) => {
          if (e.pointerType === 'mouse') m.current.hovering = true;
        }}
        onPointerLeave={(e) => {
          const s = m.current;
          if (e.pointerType !== 'mouse') return;
          s.hovering = false;
          s.tilt.tx = s.tilt.ty = 0;
          if (!s.focused) s.snapTo = null;
        }}
        onFocus={(e) => {
          m.current.focused = true;
          const index = cards.current.findIndex((c) => c?.contains(e.target));
          if (index >= 0) bringToFront(index);
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
          m.current.focused = false;
          if (!m.current.hovering) m.current.snapTo = null;
        }}
        onKeyDown={onKeyDown}
        onClickCapture={onClickCapture}
      >
        <ul className="absolute inset-0" style={{ perspective: `${PERSPECTIVE}px` }}>
          {categories.map((c, i) => (
            <li
              key={c.id}
              ref={(el) => {
                cards.current[i] = el;
              }}
              aria-label={t('home', 'slideOf', { index: i + 1, total: count })}
              className="absolute top-6 left-[calc(50%-var(--ring-card)/2)] aspect-4/5 w-(--ring-card) will-change-transform"
            >
              <div
                ref={(el) => {
                  tilts.current[i] = el;
                }}
                className="relative size-full"
              >
                <CollectionCard
                  category={c}
                  // Mouse presses do not focus the card, so a drag is not taken over by focus.
                  onMouseDown={(e) => e.preventDefault()}
                />
                <span
                  ref={(el) => {
                    dims.current[i] = el;
                  }}
                  className="pointer-events-none absolute inset-0 bg-white"
                  aria-hidden="true"
                />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function RingButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex size-11 items-center justify-center border border-forest/30 text-forest transition-colors hover:border-forest hover:bg-forest hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
    >
      {children}
    </button>
  );
}
