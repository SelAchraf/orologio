import { useCallback, useState, type FormEvent } from 'react';
import { useT } from '@/lib/i18n';
import { changeOwnUsername } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminUser } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Label } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { useFadingSuccess } from '@/features/admin/useFadingSuccess';
import { SavedInline } from '@/features/admin/SavedInline';
import { AccountInput } from './AccountInput';
import { validateAccountFields } from './accountFields';

/**
 * The super admin's own username in "Mon compte" (D-042), with the current password as
 * confirmation and its own save button. Other sessions are signed out by the server.
 */
export function UsernameChangeForm({
  user,
  onChanged,
}: {
  user: AdminUser;
  onChanged: (user: AdminUser) => void;
}) {
  const t = useT();
  const { msg, setMsg, busy, run } = useAction();
  useFadingSuccess(
    msg,
    useCallback(() => setMsg(null), [setMsg]),
  );
  const [error, setError] = useState<string>();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const username = String(form.get('username'));
    const invalid = validateAccountFields({ username }).username;
    setError(invalid ? t('adminUsers', invalid) : undefined);
    if (invalid) {
      formEl.querySelector<HTMLInputElement>('[name="username"]')?.focus();
      return;
    }
    const taken = t('adminUsers', 'errUsernameTaken');
    let updated: AdminUser | undefined;
    const ok = await run(
      async () => {
        updated = await changeOwnUsername(username, String(form.get('currentPassword'))).catch(
          (err: unknown) => {
            if (err instanceof ApiError && err.code === 'USERNAME_TAKEN') setError(taken);
            throw err;
          },
        );
      },
      {
        success: t('adminUsers', 'usernameChanged'),
        error: t('admin', 'saveError'),
        codes: {
          USERNAME_TAKEN: taken,
          INVALID_CURRENT_PASSWORD: t('adminUsers', 'errCurrentPassword'),
          VALIDATION_ERROR: t('adminUsers', 'errUsernameInvalid'),
          TOO_MANY_REQUESTS: t('admin', 'loginRateLimited'),
        },
      },
    );
    if (ok && updated) {
      // Show the name as stored (trimmed, lower-case) and clear the password.
      (formEl.elements.namedItem('username') as HTMLInputElement).value = updated.username;
      (formEl.elements.namedItem('currentPassword') as HTMLInputElement).value = '';
      onChanged(updated);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-md gap-4">
      <AccountInput
        id="account-username"
        name="username"
        label={t('adminUsers', 'username')}
        hint={t('adminUsers', 'usernameHint')}
        error={error}
        defaultValue={user.username}
        required
        maxLength={32}
        dir="ltr"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        onInput={() => setError(undefined)}
      />
      <div>
        <Label htmlFor="account-username-password" required>
          {t('adminUsers', 'currentPassword')}
        </Label>
        <PasswordInput
          id="account-username-password"
          name="currentPassword"
          dir="ltr"
          required
          maxLength={256}
          autoComplete="current-password"
          aria-describedby="account-username-password-hint"
        />
        <p id="account-username-password-hint" className="mt-1 text-xs text-muted">
          {t('adminUsers', 'usernamePasswordHint')}
        </p>
      </div>
      {msg?.kind === 'error' && <Notice kind="error">{msg.text}</Notice>}
      <div className="flex items-center gap-4">
        <Button type="submit" className="shrink-0" variant="secondary" loading={busy}>
          {busy ? t('admin', 'saving') : t('adminUsers', 'changeUsername')}
        </Button>
        <SavedInline text={msg?.kind === 'success' ? msg.text : null} />
      </div>
    </form>
  );
}
