import type { ReactNode } from 'react';
import { useT } from '@/lib/i18n';
import { Button } from './Button';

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
    <div className="border border-line bg-white px-6 py-12 text-center" role="alert">
      <p className="font-display text-2xl text-forest">{t('states', 'error')}</p>
      <p className="mt-2 text-muted">{message ?? t('states', 'errorDetail')}</p>
      {onRetry && (
        <Button variant="secondary" className="mt-6" onClick={onRetry}>
          {t('states', 'retry')}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border border-dashed border-line px-6 py-16 text-center">
      <p className="font-display text-2xl text-forest">{title}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4 border-b border-line pb-4">
      <h2 className="font-display text-3xl text-forest sm:text-4xl">{title}</h2>
      {action}
    </div>
  );
}
