import { Link, useLocation } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import type { ActionMessage } from './useAction';

/** Back link and title of a create/edit page, laid out like the product edit page. */
export function AdminFormHeader({
  backTo,
  backLabel,
  title,
}: {
  backTo: string;
  backLabel: string;
  title: string;
}) {
  return (
    <>
      <Link
        to={backTo}
        className="inline-flex items-center gap-2 text-sm text-muted hover:text-forest"
      >
        <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {backLabel}
      </Link>
      <h1 className="font-display text-display-3 text-forest">{title}</h1>
    </>
  );
}

/**
 * Sticky action bar at the bottom of a create/edit page: the result message (or a hint) on the
 * inline start, Cancel and Save on the end; full-width buttons on phones. Render it as the last
 * element of the page; when the page and its form are `flex flex-1 flex-col`, it also sits at
 * the bottom of the screen on pages shorter than the screen. `form` attaches the submit button to a form rendered elsewhere.
 */
export function AdminFormActions({
  busy,
  cancelTo,
  msg,
  submitLabel,
  busyLabel,
  hint,
  form,
  dirty,
}: {
  busy: boolean;
  cancelTo: string;
  msg: ActionMessage;
  submitLabel?: string;
  /** Shown on the button while busy; defaults to "Enregistrement…". */
  busyLabel?: string;
  hint?: string;
  form?: string;
  /** Edit pages: false keeps Save disabled until a field changes (see `useFormDirty`). */
  dirty?: boolean;
}) {
  const t = useT();
  const unchanged = dirty === false;
  const shownHint = hint ?? (unchanged ? t('admin', 'noChanges') : undefined);
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-auto -mb-6 border-t border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-10 lg:-mb-10 lg:px-10">
      <div className="flex flex-wrap items-center gap-3">
        <div
          className={`min-w-0 flex-1 basis-64 ${msg ? '' : 'hidden sm:block'}`}
          aria-live="polite"
        >
          {msg ? (
            <Notice kind={msg.kind}>{msg.text}</Notice>
          ) : (
            shownHint && <p className="text-sm text-muted">{shownHint}</p>
          )}
        </div>
        <div className="flex w-full gap-3 sm:w-auto">
          <ButtonLink to={cancelTo} variant="ghost" className="flex-1 sm:flex-none">
            {t('admin', 'cancel')}
          </ButtonLink>
          <Button
            type="submit"
            form={form}
            loading={busy}
            disabled={unchanged}
            className="flex-1 sm:flex-none"
          >
            {busy ? (busyLabel ?? t('admin', 'saving')) : (submitLabel ?? t('admin', 'save'))}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Navigation state a form page leaves for the list it returns to. */
export interface FlashState {
  flash?: { kind: 'success' | 'error'; text: string };
}

/** Shows the message a create/edit page passed back when it redirected to this list. */
export function FlashNotice() {
  const flash = (useLocation().state as FlashState | null)?.flash;
  return flash ? <Notice kind={flash.kind}>{flash.text}</Notice> : null;
}
