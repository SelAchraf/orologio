import { Logo } from '@/components/ui/Logo';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { adminLogin } from '@/services/admin';
import { ApiError } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { Input, Label, RequiredLegend } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Notice } from '@/components/admin/Notice';
import { afterSignInPath } from '@/features/admin/access';

export function AdminLoginPage() {
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  usePageMeta(t('admin', 'login'));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const form = new FormData(e.currentTarget);
    try {
      const user = await adminLogin(
        String(form.get('username') ?? '').trim(),
        String(form.get('password') ?? ''),
      );
      // Forced password change first, then the dashboard (admin) or the boutique sale (seller).
      navigate(afterSignInPath(user, locale), { replace: true });
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? t('admin', 'loginRateLimited')
          : t('admin', 'loginError'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main" className="flex min-h-dvh items-center justify-center bg-ivory px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm border border-line bg-white p-8">
        <Logo className="h-9" />
        <h1 className="mt-2 text-base font-semibold text-charcoal">{t('admin', 'login')}</h1>
        <RequiredLegend className="mt-4" />
        <div className="mt-4 space-y-4">
          <div>
            {/* Sign-in by username (D-041); the server lower-cases it. */}
            <Label htmlFor="username" required>
              {t('admin', 'username')}
            </Label>
            <Input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              maxLength={64}
              dir="ltr"
            />
          </div>
          <div>
            <Label htmlFor="password" required>
              {t('admin', 'password')}
            </Label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
              dir="ltr"
            />
          </div>
          {error && <Notice kind="error">{error}</Notice>}
          <Button type="submit" className="w-full" loading={busy}>
            {busy ? t('admin', 'signingIn') : t('admin', 'signIn')}
          </Button>
        </div>
      </form>
    </main>
  );
}
