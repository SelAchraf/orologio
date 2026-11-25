import { useCallback, useState, type FormEvent } from 'react';
import { useT } from '@/lib/i18n';
import { changeOwnPassword } from '@/services/admin';
import type { AdminUser } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { useFadingSuccess } from '@/features/admin/useFadingSuccess';
import { SavedInline } from '@/features/admin/SavedInline';
import { PASSWORD_MIN } from './userErrors';

/**
 * Current, new and confirmation fields for the signed-in user's own password (D-040). Used by
 * "Mon compte" and by the forced change at first sign-in; `onChanged` gets the updated user.
 */
export function PasswordChangeForm({
  idPrefix,
  currentLabel,
  submitLabel,
  successText,
  submitVariant = 'primary',
  onChanged,
}: {
  idPrefix: string;
  currentLabel: string;
  submitLabel: string;
  /** Shown after a change when the page stays open. */
  successText?: string;
  /** "secondary" in Mon compte, where every section's button is outlined; primary elsewhere. */
  submitVariant?: 'primary' | 'secondary';
  onChanged?: (user: AdminUser) => void;
}) {
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  useFadingSuccess(
    msg,
    useCallback(() => setMsg(null), [setMsg]),
  );
  const [mismatch, setMismatch] = useState(false);
  const id = (name: string) => `${idPrefix}-${name}`;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const current = String(form.get('currentPassword'));
    const next = String(form.get('newPassword'));
    if (next !== String(form.get('confirmPassword'))) {
      setMismatch(true);
      setMsg(null);
      return;
    }
    setMismatch(false);
    let updated: AdminUser | undefined;
    const ok = await run(
      async () => {
        updated = await changeOwnPassword(current, next);
      },
      {
        success: successText,
        error: t('admin', 'saveError'),
        codes: {
          INVALID_CURRENT_PASSWORD: t('adminUsers', 'errCurrentPassword'),
          SAME_PASSWORD: t('adminUsers', 'errSamePassword'),
          VALIDATION_ERROR: t('adminUsers', 'errValidation'),
          TOO_MANY_REQUESTS: t('admin', 'loginRateLimited'),
        },
      },
    );
    if (ok && updated) {
      formEl.reset();
      onChanged?.(updated);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-md gap-4">
      <div>
        <Label htmlFor={id('current')} required>
          {currentLabel}
        </Label>
        <PasswordInput
          id={id('current')}
          name="currentPassword"
          dir="ltr"
          required
          maxLength={256}
          autoComplete="current-password"
        />
      </div>
      <div>
        <Label htmlFor={id('new')} required>
          {t('adminUsers', 'newPassword')}
        </Label>
        <PasswordInput
          id={id('new')}
          name="newPassword"
          dir="ltr"
          required
          minLength={PASSWORD_MIN}
          maxLength={256}
          autoComplete="new-password"
          aria-describedby={id('new-hint')}
        />
        <p id={id('new-hint')} className="mt-1 text-xs text-muted">
          {t('adminUsers', 'passwordHint')}
        </p>
      </div>
      <div>
        <Label htmlFor={id('confirm')} required>
          {t('adminUsers', 'confirmPassword')}
        </Label>
        <PasswordInput
          id={id('confirm')}
          name="confirmPassword"
          dir="ltr"
          required
          minLength={PASSWORD_MIN}
          maxLength={256}
          autoComplete="new-password"
          aria-invalid={mismatch || undefined}
          aria-describedby={mismatch ? id('confirm-error') : undefined}
          onInput={() => setMismatch(false)}
        />
        {mismatch && (
          <p id={id('confirm-error')} className="mt-1 text-sm text-danger" role="alert">
            {t('adminUsers', 'errMismatch')}
          </p>
        )}
      </div>
      {msg?.kind === 'error' && <Notice kind="error">{msg.text}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" className="shrink-0" variant={submitVariant} loading={busy}>
          {busy ? t('admin', 'saving') : submitLabel}
        </Button>
        <SavedInline text={msg?.kind === 'success' ? msg.text : null} />
      </div>
    </form>
  );
}
