import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { Button } from '@/components/ui/Button';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled])';

/**
 * Catalog filters on phones and tablets: a modal panel from the inline start, like a sidebar.
 * Filters apply as they change, so the footer button only closes the panel and shows the count.
 */
export function FiltersDrawer({
  open,
  onClose,
  total,
  children,
}: {
  open: boolean;
  onClose: () => void;
  total: number;
  children: ReactNode;
}) {
  const t = useT();
  const { locale } = useLocale();
  const reduce = useReducedMotion();
  const offscreen = reduce ? 0 : locale === 'ar' ? '100%' : '-100%';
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
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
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
            tabIndex={-1}
            className="absolute inset-0 bg-charcoal/40"
            aria-label={t('catalog', 'closeFilters')}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={t('catalog', 'filters')}
            className="absolute inset-y-0 inset-s-0 flex w-96 max-w-[90vw] flex-col bg-ivory shadow-xl"
            initial={{ x: offscreen }}
            animate={{ x: 0 }}
            exit={{ x: offscreen }}
            transition={{ type: 'tween', ease: [0.16, 1, 0.3, 1], duration: reduce ? 0 : 0.3 }}
          >
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="font-display text-2xl text-forest">{t('catalog', 'filters')}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label={t('catalog', 'closeFilters')}
                className="-me-2.5 p-2.5 text-forest"
              >
                <X className="size-6" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
            <div className="border-t border-line px-6 py-4">
              <Button type="button" className="w-full" onClick={onClose}>
                {t('catalog', total === 1 ? 'showResult' : 'showResults', { count: total })}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
