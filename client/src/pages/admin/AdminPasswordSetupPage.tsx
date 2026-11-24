import { useLoaderData, useNavigate } from 'react-router';
import { Logo } from '@/components/ui/Logo';
import { useLocale, useT } from '@/lib/i18n';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { adminLogout } from '@/services/admin';
import type { AdminUser } from '@/types/admin';
import { landingPath } from '@/features/admin/access';
import { PasswordChangeForm } from '@/features/admin/users/PasswordChangeForm';

/**
 * Forced password change (D-040): an account created or reset by an admin opens here, alone like
 * the sign-in page, until its owner replaces the temporary password.
 */
export function AdminPasswordSetupPage() {
  const { user } = useLoaderData() as { user: AdminUser };
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  usePageMeta(t('adminUsers', 'setupTitle'));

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
        <h1 className="mt-2 text-base font-semibold text-charcoal">
          {t('adminUsers', 'setupTitle')}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {t('adminUsers', 'setupHint', { name: user.fullName })}
        </p>
        <div className="mt-6">
          <PasswordChangeForm
            idPrefix="setup"
            currentLabel={t('adminUsers', 'setupTempPassword')}
            submitLabel={t('adminUsers', 'setupSubmit')}
            onChanged={(updated) => navigate(landingPath(locale, updated.role), { replace: true })}
          />
        </div>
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
