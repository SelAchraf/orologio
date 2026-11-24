import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { adminLogout, updateMe } from '@/services/admin';
import { Button } from '@/components/ui/Button';
import type { AdminUser } from '@/types/admin';
import { landingPath, needsAccountSetup } from '@/features/admin/access';
import { PasswordChangeForm } from '@/features/admin/users/PasswordChangeForm';
import { ProfileForm } from '@/features/admin/users/ProfileForm';

/**
 * Account setup, alone like the sign-in page, before the panel opens:
 * - the forced password change of an account created or reset by an admin (D-040);
 * - the phone of an account migrated from email sign-in, which has only a placeholder (D-041).
 * Each step disappears once done; when none is left, the user goes to their landing screen.
 */
export function AdminPasswordSetupPage() {
  const loaded = (useLoaderData() as { user: AdminUser }).user;
  const [user, setUser] = useState(loaded);
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const title = t('adminUsers', user.mustChangePassword ? 'setupTitle' : 'completeTitle');
  usePageMeta(title);

  function next(updated: AdminUser) {
    // Keep the steps already done; the answer carries the flags as the server now sees them.
    setUser(updated);
    if (!needsAccountSetup(updated)) navigate(landingPath(locale, updated.role), { replace: true });
  }

  async function logout() {
    try {
      await adminLogout();
    } finally {
      navigate(adminPaths.login(locale), { replace: true });
    }
  }

  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-ivory px-4 py-10">
      <div className="w-full max-w-md border border-line bg-white p-8">
        <Logo className="h-9" />
        <h1 className="mt-2 text-base font-semibold text-charcoal">{title}</h1>
        <p className="mt-2 text-sm text-muted">
          {t('adminUsers', user.mustChangePassword ? 'setupHint' : 'completeHint', {
            name: user.fullName,
            username: user.username,
          })}
        </p>
        {user.phoneMissing && (
          <section className="mt-6" aria-labelledby="setup-phone-title">
            <h2 id="setup-phone-title" className="text-sm font-semibold text-forest">
              {t('adminUsers', 'phoneStepTitle')}
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted">{t('adminUsers', 'phoneStepHint')}</p>
            <ProfileForm
              user={user}
              idPrefix="setup"
              fields={['phone']}
              onSave={(input) => updateMe(input)}
              onSaved={next}
              footer={(busy) => (
                <Button type="submit" loading={busy}>
                  {busy ? t('admin', 'saving') : t('adminUsers', 'savePhone')}
                </Button>
              )}
            />
          </section>
        )}
        {user.mustChangePassword && (
          <section
            className={`mt-6 ${user.phoneMissing ? 'border-t border-line pt-6' : ''}`}
            aria-labelledby="setup-password-title"
          >
            <h2 id="setup-password-title" className="mb-4 text-sm font-semibold text-forest">
              {t('adminUsers', 'passwordStepTitle')}
            </h2>
            <PasswordChangeForm
              idPrefix="setup"
              currentLabel={t('adminUsers', 'setupTempPassword')}
              submitLabel={t('adminUsers', 'setupSubmit')}
              onChanged={next}
            />
          </section>
        )}
        <button
          type="button"
          onClick={logout}
          className="mt-6 inline-flex min-h-10 items-center text-sm text-muted underline-offset-4 transition-colors hover:text-danger hover:underline"
        >
          {t('admin', 'logout')}
        </button>
      </div>
    </main>
  );
}
