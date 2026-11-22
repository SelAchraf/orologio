import { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronDown, X } from 'lucide-react';
import { Link } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';
import type { NavItem } from './storeNav';

const topLink =
  'flex min-h-14 items-center border-b font-display text-2xl text-forest transition-colors hover:border-forest';

/** An item with children: a button that shows its links indented below it (accordion). */
function NavSection({ item, onNavigate }: { item: NavItem; onNavigate: () => void }) {
  const id = useId();
  // Open from the start when one of its links is the current page.
  const [expanded, setExpanded] = useState(() => Boolean(item.children?.some((c) => c.current)));
  return (
    <div className="border-b border-line">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={id}
        onClick={() => setExpanded((v) => !v)}
        className="flex min-h-14 w-full items-center justify-between gap-3 text-start font-display text-2xl text-forest"
      >
        {item.label}
        <ChevronDown
          className={`size-5 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      <ul id={id} hidden={!expanded} className="pb-3">
        {item.children?.map((child) => (
          <li key={child.to}>
            <Link
              to={child.to!}
              aria-current={child.current}
              onClick={onNavigate}
              className={`flex min-h-11 items-center gap-3 ps-4 text-base transition-colors hover:text-forest ${
                child.current ? 'text-forest' : 'text-charcoal'
              }`}
            >
              <span
                className={`size-1.5 shrink-0 rounded-full ${child.current ? 'bg-champagne' : 'bg-transparent'}`}
                aria-hidden="true"
              />
              {child.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MobileNav({
  open,
  onClose,
  items,
}: {
  open: boolean;
  onClose: () => void;
  items: NavItem[];
}) {
  const t = useT();
  const { locale } = useLocale();
  const reduce = useReducedMotion();
  // The panel sits at the inline end, so it leaves towards the left in Arabic and the right in French.
  const offscreen = reduce ? 0 : locale === 'ar' ? '-100%' : '100%';
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled])',
        );
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!first || !last) return;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 lg:hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0 : 0.2 }}
        >
          <button
            type="button"
            className="absolute inset-0 bg-charcoal/40"
            aria-label={t('nav', 'closeMenu')}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('nav', 'menu')}
            className="absolute inset-y-0 inset-e-0 flex w-80 max-w-[85vw] flex-col bg-ivory p-6 shadow-xl"
            initial={{ x: offscreen }}
            animate={{ x: 0 }}
            exit={{ x: offscreen }}
            transition={{ type: 'tween', ease: [0.16, 1, 0.3, 1], duration: reduce ? 0 : 0.3 }}
          >
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl tracking-[0.2em] text-forest" dir="ltr">
                OROLOGIO
              </span>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={t('nav', 'closeMenu')}
                className="-me-2.5 p-2.5 text-forest"
              >
                <X className="size-6" aria-hidden="true" />
              </button>
            </div>
            <nav className="mt-10 flex flex-col gap-1" aria-label={t('nav', 'menu')}>
              {items.map((item) =>
                item.children ? (
                  <NavSection key={item.label} item={item} onNavigate={onClose} />
                ) : (
                  <Link
                    key={item.to}
                    to={item.to!}
                    aria-current={item.current}
                    onClick={onClose}
                    className={`${topLink} ${item.current ? 'border-forest' : 'border-line'}`}
                  >
                    {item.label}
                  </Link>
                ),
              )}
            </nav>
            <div className="mt-auto border-t border-line pt-6">
              <LanguageSwitcher />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
