import { useRef, type ReactNode } from 'react';
import { motion, useInView } from 'framer-motion';
import { EASE_OUT, IN_VIEW } from '@/components/motion/ease';
import { useT } from '@/lib/i18n';
import { Button } from './Button';
import { SiteImage } from './SiteImage';

export function Spinner({ label }: { label?: string }) {
  const t = useT();
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-muted" role="status">
      <span
        className="size-5 animate-spin rounded-full border-2 border-forest border-t-transparent"
        aria-hidden="true"
      />
      <span>{label ?? t('states', 'loading')}</span>
    </div>
  );
}

export function ErrorState({ onRetry, message }: { onRetry?: () => void; message?: string }) {
  const t = useT();
  return (
    <div
      className="border border-line border-t-danger bg-white px-6 py-14 text-center"
      role="alert"
    >
      <p className="font-display text-display-4 text-forest">{t('states', 'error')}</p>
      <p className="mx-auto mt-3 max-w-md text-muted">{message ?? t('states', 'errorDetail')}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-6" onClick={onRetry}>
          {t('states', 'retry')}
        </Button>
      )}
    </div>
  );
}

/** `illustrated` adds the empty-tray photograph above the message; use it for a page's main empty state. */
export function EmptyState({
  title,
  children,
  illustrated = false,
}: {
  title: string;
  children?: ReactNode;
  illustrated?: boolean;
}) {
  return (
    <div className="border border-line bg-white/60 px-6 py-16 text-center sm:py-20">
      {illustrated && (
        <SiteImage
          name="empty-tray"
          alt=""
          sizes="288px"
          className="mx-auto mb-8 h-auto w-full max-w-72"
        />
      )}
      <p className="mx-auto max-w-xl font-display text-display-4 text-forest">{title}</p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

export function SectionHeading({
  title,
  action,
  id,
}: {
  title: string;
  action?: ReactNode;
  /** Lets the surrounding section point at its heading with aria-labelledby. */
  id?: string;
}) {
  // The heading row is observed, not the rule: a rule scaled to zero width has no area to observe.
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, IN_VIEW);
  return (
    <div ref={ref} className="relative mb-10 flex items-end justify-between gap-6 pb-5">
      <h2 id={id} className="font-display text-display-3 text-forest">
        {title}
      </h2>
      {action}
      {/* The rule draws in from the reading-start edge the first time the heading is seen. */}
      <motion.span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px origin-left bg-line rtl:origin-right"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: seen ? 1 : 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT }}
      />
    </div>
  );
}
