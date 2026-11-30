import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { createToastStore, type Toast, type ToastStore } from './toast-store';
import { ToastContext } from './toast-context';

/**
 * Short notices such as "Ajouté au panier" (D-050). Mounted once in LocaleBoundary, above every
 * page, so a toast survives navigation; it needs the router (its link) and the translations.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createToastStore);
  useEffect(() => () => store.destroy(), [store]);
  const api = useMemo(() => ({ show: store.show, dismiss: store.dismiss }), [store]);
  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport store={store} />
    </ToastContext.Provider>
  );
}

/**
 * Bottom of the screen on phones (full width inside the page gutter), bottom end corner from `sm`
 * (right in French, left in Arabic). The live region is always in the page so screen readers
 * announce each new toast; nothing here ever takes focus.
 */
function ToastViewport({ store }: { store: ToastStore }) {
  const t = useT();
  const toasts = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) store.resume();
  };

  return (
    <section
      aria-label={t('toast', 'region')}
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 sm:inset-x-auto sm:end-6 sm:bottom-6 sm:w-96"
    >
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col gap-2"
        onMouseEnter={store.pause}
        onMouseLeave={store.resume}
        onFocus={store.pause}
        onBlur={onBlur}
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} onClose={() => store.dismiss(toast.id)} />
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

function ToastItem({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const t = useT();
  return (
    // Under reduced motion MotionConfig (App.tsx) drops the slide and layout moves; the fade stays.
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="pointer-events-auto flex items-start gap-3 border-s-2 border-champagne bg-forest py-3.5 ps-4 pe-2 text-ivory"
    >
      <Check className="mt-0.5 size-4 shrink-0 text-champagne" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-medium">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 break-words text-ivory/80">{toast.description}</p>
        )}
        {toast.action && (
          <Link
            to={toast.action.to}
            onClick={onClose}
            className="mt-2 inline-block font-medium underline decoration-champagne decoration-2 underline-offset-4 hover:decoration-ivory"
          >
            {toast.action.label}
          </Link>
        )}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label={t('toast', 'close')}
        className="-my-3 inline-flex size-11 shrink-0 items-center justify-center text-ivory/70 transition-colors hover:text-ivory"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
    </motion.div>
  );
}
