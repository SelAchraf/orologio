import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { Link, useLocation } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import type { NavItem } from './storeNav';

/** Delay before a hover-opened panel closes, so the pointer can travel into it. */
const CLOSE_DELAY = 150;

/**
 * Header disclosure (D-036): a button that shows a list of links under it. Opens on click, and
 * on mouse hover with a short close delay. Closes on Escape (focus returns to the button), on an
 * outside click, when focus leaves, and on navigation. The button is never marked current; the
 * link for the current page is (`aria-current`, forest text and a champagne marker).
 */
export function NavDropdown({ item }: { item: NavItem }) {
  const panelId = `${useId()}-panel`;
  const reduce = useReducedMotion();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  // Opened by hovering: a click then keeps it open instead of closing it straight away.
  const byHover = useRef(false);

  // Close on navigation (a link in the panel, the back button, a filter change…).
  const [seenKey, setSeenKey] = useState(location.key);
  if (seenKey !== location.key) {
    setSeenKey(location.key);
    setOpen(false);
  }

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: globalThis.PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const inside = wrapRef.current?.contains(document.activeElement);
      setOpen(false);
      if (inside) triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  function onPointerEnter(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(closeTimer.current);
    if (!open) {
      byHover.current = true;
      setOpen(true);
    }
  }

  function onPointerLeave(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      // Keep it open while keyboard focus is inside.
      if (!wrapRef.current?.contains(document.activeElement)) setOpen(false);
    }, CLOSE_DELAY);
  }

  function onClick() {
    window.clearTimeout(closeTimer.current);
    if (open && byHover.current) {
      byHover.current = false;
      return;
    }
    byHover.current = false;
    setOpen((v) => !v);
  }

  return (
    <div
      ref={wrapRef}
      className="relative"
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onClick}
        className={`inline-flex items-center gap-1.5 pt-1 text-sm tracking-wide transition-colors hover:text-forest ${open ? 'text-forest' : 'text-charcoal'}`}
      >
        <span className="link-draw">{item.label}</span>
        <ChevronDown
          className={`size-4 transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <AnimatePresence>
        {open && (
          // The transparent top padding bridges the header so the pointer never crosses a gap.
          <motion.div
            id={panelId}
            className="absolute inset-s-0 top-full z-50 -ms-5 pt-7"
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: reduce ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <ul className="min-w-52 border border-line bg-ivory py-2 shadow-lift">
              {item.children?.map((child) => (
                <li key={child.to}>
                  <Link
                    to={child.to!}
                    aria-current={child.current}
                    className={`flex min-h-10 items-center gap-3 px-5 text-sm tracking-wide transition-colors hover:bg-white hover:text-forest focus-visible:outline-offset-[-3px] ${
                      child.current ? 'text-forest' : 'text-charcoal'
                    }`}
                  >
                    <span
                      className={`size-1.5 shrink-0 rounded-full ${child.current ? 'bg-champagne' : 'bg-transparent'}`}
                      aria-hidden="true"
                    />
                    <span className="link-draw">{child.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
