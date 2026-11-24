import { useEffect, useRef, useState } from 'react';
import { useRevalidator, useRouteLoaderData } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { updateMe } from '@/services/admin';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/admin/Notice';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { SAVED_NOTICE_MS } from '@/features/admin/useFadingSuccess';
import { SavedInline } from '@/features/admin/SavedInline';
import type { AdminLayoutData } from '@/features/admin/AdminLayout';
import { RoleWithNote } from '@/features/admin/users/UserBadges';
import { UsernameChangeForm } from '@/features/admin/users/UsernameChangeForm';
import { PasswordChangeForm } from '@/features/admin/users/PasswordChangeForm';
import { ProfileForm } from '@/features/admin/users/ProfileForm';

/**
 * "Mon compte" (D-040, D-041): every signed-in user changes their own name, phone, contact email
 * and password here. The role is shown read-only. The username too, except for the super admin,
 * who changes it here with their current password (D-042); others have theirs changed by an admin.
 */
export function AdminAccountPage() {
  const { user } = useRouteLoaderData('admin') as AdminLayoutData;
  const t = useT();
  const revalidator = useRevalidator();
  usePageMeta(t('adminUsers', 'accountTitle'));
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef);
  const [saved, setSaved] = useState(false);
  const isOwner = user.role === 'SUPER_ADMIN';
  // "Profil enregistré" shows beside the button for 2 seconds, then goes away.
  useEffect(() => {
    if (!saved) return;
    const id = window.setTimeout(() => setSaved(false), SAVED_NOTICE_MS);
    return () => window.clearTimeout(id);
  }, [saved]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-display-3 text-forest">{t('adminUsers', 'accountTitle')}</h1>

      <section className="grid gap-4 border border-line bg-white p-6">
        <div>
          <h2 className="font-display text-2xl text-forest">{t('adminUsers', 'profile')}</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            {t(
              'adminUsers',
              isOwner
                ? 'profileHintOwner'
                : user.role === 'ADMIN'
                  ? 'profileHintAdmin'
                  : 'profileHint',
            )}
          </p>
        </div>
        <dl className="grid gap-3 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-8">
          {!isOwner && (
            <>
              <dt className="text-muted">{t('adminUsers', 'username')}</dt>
              <dd dir="ltr" className="text-start font-medium rtl:text-end">
                {user.username}
              </dd>
            </>
          )}
          <dt className="text-muted">{t('adminUsers', 'role')}</dt>
          <dd>
            <RoleWithNote role={user.role} />
          </dd>
        </dl>
        {user.phoneMissing && <Notice kind="info">{t('adminUsers', 'phoneMissingNotice')}</Notice>}
        <ProfileForm
          ref={formRef}
          user={user}
          idPrefix="account"
          onSave={(input) => updateMe(input)}
          onSaved={() => {
            reset();
            setSaved(true);
            // The sidebar shows the name from the admin layout loader.
            revalidator.revalidate();
          }}
          onChange={() => setSaved(false)}
          footer={(busy) => (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button type="submit" variant="secondary" loading={busy} disabled={!dirty}>
                {t('admin', 'save')}
              </Button>
              <SavedInline text={saved && !dirty ? t('adminUsers', 'profileSaved') : null} />
            </div>
          )}
        />
      </section>

      {/* The owner's username and password cards sit side by side on wide screens (D-042). */}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        {isOwner && (
          <section className="grid gap-4 border border-line bg-white p-6">
            <div>
              <h2 className="font-display text-2xl text-forest">
                {t('adminUsers', 'usernameTitle')}
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-muted">
                {t('adminUsers', 'usernameOwnerHint')}
              </p>
            </div>
            <UsernameChangeForm user={user} onChanged={() => revalidator.revalidate()} />
          </section>
        )}

        <section
          className={`grid gap-4 border border-line bg-white p-6 ${isOwner ? '' : 'lg:col-span-2'}`}
        >
          <div>
            <h2 className="font-display text-2xl text-forest">
              {t('adminUsers', 'passwordTitle')}
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              {t('adminUsers', 'passwordSessionsHint')}
            </p>
          </div>
          <PasswordChangeForm
            idPrefix="account-password"
            currentLabel={t('adminUsers', 'currentPassword')}
            submitLabel={t('adminUsers', 'changePassword')}
            successText={t('adminUsers', 'passwordChanged')}
            submitVariant="secondary"
          />
        </section>
      </div>
    </div>
  );
}
