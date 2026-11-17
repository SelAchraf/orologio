import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { NavLink } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

export interface NavItem {
  to: string;
  label: string;
  end?: boolean;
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
              {items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex min-h-14 items-center border-b font-display text-2xl text-forest transition-colors hover:border-forest ${isActive ? 'border-forest' : 'border-line'}`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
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
