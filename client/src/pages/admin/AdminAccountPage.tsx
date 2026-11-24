import { useRef, type FormEvent } from 'react';
import { useRevalidator, useRouteLoaderData } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { updateMe } from '@/services/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { text } from '@/features/admin/catalog/form';
import type { AdminLayoutData } from '@/features/admin/AdminLayout';
import { RoleBadge } from '@/features/admin/users/UserBadges';
import { PasswordChangeForm } from '@/features/admin/users/PasswordChangeForm';

/** "Mon compte" (D-040): every signed-in user changes their own name and password here. */
export function AdminAccountPage() {
  const { user } = useRouteLoaderData('admin') as AdminLayoutData;
  const t = useT();
  const revalidator = useRevalidator();
  usePageMeta(t('adminUsers', 'accountTitle'));
  const { msg, busy, run } = useAction();
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef);

  async function onSaveName(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fullName = text(new FormData(e.currentTarget), 'fullName');
    const ok = await run(() => updateMe(fullName), {
      success: t('adminUsers', 'nameSaved'),
      error: t('admin', 'saveError'),
    });
    if (ok) {
      reset();
      // The sidebar shows the name from the admin layout loader.
      revalidator.revalidate();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-display-3 text-forest">{t('adminUsers', 'accountTitle')}</h1>

      <section className="grid gap-4 border border-line bg-white p-6">
        <h2 className="font-display text-2xl text-forest">{t('adminUsers', 'profile')}</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-8">
          <dt className="text-muted">{t('adminUsers', 'email')}</dt>
          <dd dir="ltr" className="text-start rtl:text-end">
            {user.email}
          </dd>
          <dt className="text-muted">{t('adminUsers', 'role')}</dt>
          <dd>
            <RoleBadge role={user.role} />
          </dd>
        </dl>
        <form
          ref={formRef}
          onSubmit={onSaveName}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="sm:w-80">
            <Label htmlFor="fullName" required>
              {t('adminUsers', 'fullName')}
            </Label>
            <Input
              id="fullName"
              name="fullName"
              defaultValue={user.fullName}
              required
              maxLength={120}
              autoComplete="name"
            />
          </div>
          <Button type="submit" variant="secondary" loading={busy} disabled={!dirty}>
            {t('admin', 'save')}
          </Button>
        </form>
        <p className="text-xs text-muted">{t('adminUsers', 'emailHint')}</p>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </section>

      <section className="grid gap-4 border border-line bg-white p-6">
        <div>
          <h2 className="font-display text-2xl text-forest">{t('adminUsers', 'passwordTitle')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t('adminUsers', 'passwordSessionsHint')}
          </p>
        </div>
        <PasswordChangeForm
          idPrefix="account-password"
          currentLabel={t('adminUsers', 'currentPassword')}
          submitLabel={t('adminUsers', 'changePassword')}
          successText={t('adminUsers', 'passwordChanged')}
        />
      </section>
    </div>
  );
}
