import { Link, useLocation } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Button } from '@/components/ui/Button';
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

/** Save and cancel under a create/edit form, with the result message beside them. */
export function AdminFormActions({
  busy,
  cancelTo,
  msg,
  submitLabel,
}: {
  busy: boolean;
  cancelTo: string;
  msg: ActionMessage;
  submitLabel?: string;
}) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center gap-4">
      <Button type="submit" loading={busy}>
        {busy ? t('admin', 'saving') : (submitLabel ?? t('admin', 'save'))}
      </Button>
      <Link to={cancelTo} className="text-sm underline underline-offset-4">
        {t('admin', 'cancel')}
      </Link>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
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
