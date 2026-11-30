import { useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useNavigate, useRevalidator, useRouteLoaderData } from 'react-router';
import { useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import { createUser, deleteUser, resetUserPassword, updateUser } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminUserDetail, AssignableRole } from '@/types/admin';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox, Label, RequiredLegend, Select } from '@/components/ui/Field';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { text } from '@/features/admin/catalog/form';
import {
  AdminFormActions,
  AdminFormHeader,
  FlashNotice,
  type FlashState,
} from '@/features/admin/AdminFormPage';
import type { AdminLayoutData } from '@/features/admin/AdminLayout';
import { RoleBadge, RoleWithNote, UserStatus } from '@/features/admin/users/UserBadges';
import { PASSWORD_MIN, useUserErrorCodes } from '@/features/admin/users/userErrors';
import { AccountInput } from '@/features/admin/users/AccountInput';
import { roleOptions } from '@/features/admin/users/roleOptions';
import {
  TAKEN_FIELD,
  validateAccountFields,
  type AccountField,
} from '@/features/admin/users/accountFields';

export interface AdminUserEditData {
  /** null on the "new user" route. */
  user: AdminUserDetail | null;
}

/**
 * Create a staff account, or edit one: details, active toggle, password reset, delete (D-040).
 * An account the signed-in user cannot manage opens read-only, and the super admin's account is
 * never offered for deactivation, demotion, reset or deletion (D-042).
 */
export function AdminUserEditPage() {
  const { user } = useLoaderData() as AdminUserEditData;
  const { user: me } = useRouteLoaderData('admin') as AdminLayoutData;
  const { locale } = useLocale();
  const t = useT();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  const codes = useUserErrorCodes();
  const { msg, busy, run } = useAction();
  const reset = useAction({ keepSuccess: true });
  const removal = useAction();
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset: resetDirty } = useFormDirty(formRef);
  const title = user ? user.fullName : t('adminUsers', 'newUser');
  usePageMeta(title);
  const list = adminPaths.users(locale);
  const isSelf = user?.id === me.id;
  // The server's canManage decides; the super admin's account is never editable by someone else.
  const readOnly = Boolean(user && (!user.canManage || user.role === 'SUPER_ADMIN'));
  const roles = roleOptions(me.role);
  /** Field errors: client checks before sending, or the field a *_TAKEN answer points at. */
  const [errors, setErrors] = useState<Partial<Record<AccountField, string>>>({});
  // A migrated account may keep its placeholder phone; the person is asked for it at sign-in.
  const phoneOptional = Boolean(user?.phoneMissing);

  /** Marks the field of a USERNAME_TAKEN / PHONE_TAKEN / EMAIL_TAKEN answer, then lets useAction show it. */
  function markTaken(err: unknown): never {
    const field = err instanceof ApiError ? TAKEN_FIELD[err.code] : undefined;
    if (field && err instanceof ApiError) setErrors({ [field]: codes[err.code] });
    throw err;
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const phone = text(form, 'phone');
    const values = { username: text(form, 'username'), phone, email: text(form, 'email') };
    const found = validateAccountFields(
      phoneOptional && !phone ? { ...values, phone: undefined } : values,
    );
    const keys = Object.keys(found) as AccountField[];
    setErrors(Object.fromEntries(keys.map((k) => [k, t('adminUsers', found[k]!)])));
    if (keys.length) {
      formEl.querySelector<HTMLInputElement>(`[name="${keys[0]}"]`)?.focus();
      return;
    }
    const details = {
      username: values.username,
      fullName: text(form, 'fullName'),
      ...(phone ? { phone } : {}),
      email: values.email || null,
      role: text(form, 'role') as AssignableRole,
    };
    if (!user) {
      const ok = await run(
        () =>
          createUser({ ...details, phone, password: String(form.get('password')) }).catch(
            markTaken,
          ),
        {
          error: t('admin', 'saveError'),
          codes,
        },
      );
      if (ok) {
        navigate(list, {
          state: {
            flash: { kind: 'success', text: t('adminUsers', 'created'), keep: true },
          } satisfies FlashState,
        });
      }
      return;
    }
    const ok = await run(
      () =>
        updateUser(user.id, { ...details, isActive: form.get('isActive') === 'on' }).catch(
          markTaken,
        ),
      { success: t('admin', 'saved'), error: t('admin', 'saveError'), codes },
    );
    if (ok) {
      resetDirty();
      revalidator.revalidate();
    }
  }

  async function onReset(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || reset.busy) return;
    const field = e.currentTarget;
    const password = String(new FormData(field).get('newPassword'));
    const ok = await reset.run(() => resetUserPassword(user.id, password), {
      success: t('adminUsers', 'resetDone'),
      error: t('admin', 'saveError'),
      codes,
    });
    if (ok) {
      field.reset();
      revalidator.revalidate();
    }
  }

  async function onDelete() {
    if (!user || !window.confirm(t('adminUsers', 'confirmDelete'))) return;
    const ok = await removal.run(() => deleteUser(user.id), {
      error: t('admin', 'saveError'),
      codes,
    });
    if (ok) {
      navigate(list, {
        replace: true,
        state: {
          flash: { kind: 'success', text: t('adminUsers', 'deleted') },
        } satisfies FlashState,
      });
    }
  }

  if (user && isSelf) {
    return (
      <div className="space-y-6">
        <AdminFormHeader backTo={list} backLabel={t('adminUsers', 'backToUsers')} title={title} />
        <section className="max-w-2xl space-y-4 border border-line bg-white p-6">
          <AccountSummary user={user} />
          <p className="text-sm text-charcoal">
            {t('adminUsers', user.role === 'SUPER_ADMIN' ? 'ownAccountOwner' : 'ownAccount')}
          </p>
          <ButtonLink to={adminPaths.account(locale)} variant="secondary">
            {t('adminUsers', 'openAccount')}
          </ButtonLink>
        </section>
      </div>
    );
  }

  if (user && readOnly) {
    return (
      <div className="space-y-6">
        <AdminFormHeader backTo={list} backLabel={t('adminUsers', 'backToUsers')} title={title} />
        <section className="max-w-2xl space-y-4 border border-line bg-white p-6">
          <AccountSummary user={user} />
          <dl className="grid gap-3 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-8">
            <dt className="text-muted">{t('adminUsers', 'username')}</dt>
            <dd dir="ltr" className="text-start font-medium rtl:text-end">
              {user.username}
            </dd>
            <dt className="text-muted">{t('adminUsers', 'phone')}</dt>
            <dd className="tabular-nums">
              {user.phoneMissing ? (
                <span className="text-warning">{t('adminUsers', 'phonePending')}</span>
              ) : (
                <span dir="ltr">{user.phone}</span>
              )}
            </dd>
            <dt className="text-muted">{t('adminUsers', 'email')}</dt>
            <dd>{user.email ? <span dir="ltr">{user.email}</span> : t('admin', 'none')}</dd>
          </dl>
          <Notice kind="info">{t('adminUsers', 'readOnly')}</Notice>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col space-y-6">
      <AdminFormHeader backTo={list} backLabel={t('adminUsers', 'backToUsers')} title={title} />
      <FlashNotice />

      <form
        id="user-form"
        ref={formRef}
        onSubmit={onSubmit}
        className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2"
      >
        <h2 className="font-display text-2xl text-forest sm:col-span-2">
          {t('adminUsers', 'details')}
        </h2>
        <RequiredLegend className="sm:col-span-2" />
        {user && (
          <div className="sm:col-span-2">
            <AccountSummary user={user} />
          </div>
        )}
        <AccountInput
          id="username"
          name="username"
          label={t('adminUsers', 'username')}
          hint={t('adminUsers', 'usernameHint')}
          error={errors.username}
          defaultValue={user?.username ?? ''}
          required
          maxLength={32}
          dir="ltr"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        <AccountInput
          id="fullName"
          name="fullName"
          label={t('adminUsers', 'fullName')}
          defaultValue={user?.fullName ?? ''}
          required
          maxLength={120}
          autoComplete="off"
        />
        <AccountInput
          id="phone"
          name="phone"
          phone
          dir="ltr"
          label={t('adminUsers', 'phone')}
          hint={phoneOptional ? t('adminUsers', 'phonePendingAdminHint') : undefined}
          error={errors.phone}
          defaultValue={user && !user.phoneMissing ? user.phone : ''}
          required={!phoneOptional}
          autoComplete="off"
        />
        <AccountInput
          id="email"
          name="email"
          type="text"
          inputMode="email"
          dir="ltr"
          label={t('adminUsers', 'emailOptional')}
          error={errors.email}
          defaultValue={user?.email ?? ''}
          maxLength={254}
          autoComplete="off"
        />
        {roles.length > 1 ? (
          <div>
            <Label htmlFor="role" required>
              {t('adminUsers', 'role')}
            </Label>
            <Select
              id="role"
              name="role"
              required
              defaultValue={user?.role ?? 'SELLER'}
              aria-describedby="role-hint"
            >
              {roles.map((role) => (
                <option key={role} value={role}>
                  {t('adminUsers', `role_${role}`)}
                </option>
              ))}
            </Select>
            <p id="role-hint" className="mt-1 text-xs text-muted">
              {t('adminUsers', 'roleHint')}
            </p>
          </div>
        ) : (
          // A single choice (an admin gives only SELLER, D-042): shown, not offered.
          <div>
            <input type="hidden" name="role" value={roles[0] ?? 'SELLER'} />
            <p className="text-sm font-medium text-charcoal">{t('adminUsers', 'role')}</p>
            <p className="mt-2">
              <RoleBadge role={roles[0] ?? 'SELLER'} />
            </p>
            <p className="mt-1 text-xs text-muted">{t('adminUsers', 'roleSellerOnlyHint')}</p>
          </div>
        )}
        {user ? (
          <div>
            <Checkbox
              id="isActive"
              name="isActive"
              label={t('adminUsers', 'activeAccount')}
              defaultChecked={user.isActive}
              aria-describedby="active-hint"
            />
            <p id="active-hint" className="text-xs text-muted">
              {t('adminUsers', 'deactivateHint')}
            </p>
          </div>
        ) : (
          <div>
            <Label htmlFor="password" required>
              {t('adminUsers', 'tempPassword')}
            </Label>
            <PasswordInput
              id="password"
              name="password"
              dir="ltr"
              required
              minLength={PASSWORD_MIN}
              maxLength={256}
              autoComplete="new-password"
              aria-describedby="password-hint"
            />
            <p id="password-hint" className="mt-1 text-xs text-muted">
              {t('adminUsers', 'tempPasswordHint')}
            </p>
          </div>
        )}
      </form>

      {user && (
        <section className="grid gap-4 border border-line bg-white p-6">
          <div>
            <h2 className="font-display text-2xl text-forest">{t('adminUsers', 'resetTitle')}</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">{t('adminUsers', 'resetHint')}</p>
            <RequiredLegend className="mt-2" />
          </div>
          <form onSubmit={onReset} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:w-80">
              <Label htmlFor="newPassword" required>
                {t('adminUsers', 'newTempPassword')}
              </Label>
              <PasswordInput
                id="newPassword"
                name="newPassword"
                dir="ltr"
                required
                minLength={PASSWORD_MIN}
                maxLength={256}
                autoComplete="new-password"
              />
            </div>
            <Button type="submit" variant="secondary" loading={reset.busy}>
              {t('adminUsers', 'resetButton')}
            </Button>
          </form>
          {reset.msg && <Notice kind={reset.msg.kind}>{reset.msg.text}</Notice>}
        </section>
      )}

      {user && (
        <section className="grid gap-3 border border-line bg-white p-6">
          <h2 className="font-display text-2xl text-forest">{t('adminUsers', 'deleteTitle')}</h2>
          {user.hasHistory ? (
            <p className="max-w-2xl text-sm text-muted">{t('adminUsers', 'historyHint')}</p>
          ) : (
            <>
              <p className="max-w-2xl text-sm text-muted">{t('adminUsers', 'deleteHint')}</p>
              <div>
                <button
                  type="button"
                  onClick={onDelete}
                  disabled={removal.busy}
                  className="inline-flex min-h-11 items-center border border-danger/50 px-5 text-sm font-medium text-danger transition-[background-color,color,scale] duration-150 hover:bg-danger hover:text-white active:scale-[0.98] disabled:opacity-50 motion-reduce:transition-none"
                >
                  {t('adminUsers', 'deleteButton')}
                </button>
              </div>
            </>
          )}
          {removal.msg && <Notice kind={removal.msg.kind}>{removal.msg.text}</Notice>}
        </section>
      )}

      <AdminFormActions
        form="user-form"
        busy={busy}
        cancelTo={list}
        msg={msg}
        dirty={user ? dirty : undefined}
        submitLabel={user ? undefined : t('adminUsers', 'createUser')}
      />
    </div>
  );
}

/** Role, status, password flag and dates of an existing account. */
function AccountSummary({ user }: { user: AdminUserDetail }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <dl className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <div className="flex items-center gap-2">
        <dt className="sr-only">{t('adminUsers', 'role')}</dt>
        <dd>
          <RoleWithNote role={user.role} />
        </dd>
      </div>
      <div className="flex items-center gap-2">
        <dt className="sr-only">{t('adminUsers', 'status')}</dt>
        <dd>
          <UserStatus active={user.isActive} />
        </dd>
      </div>
      {user.mustChangePassword && (
        <div>
          <dt className="sr-only">{t('adminUsers', 'passwordTitle')}</dt>
          <dd className="text-warning">{t('adminUsers', 'passwordPending')}</dd>
        </div>
      )}
      <div className="flex gap-1.5 text-muted">
        <dt>{t('adminUsers', 'lastLoginLabel')}</dt>
        <dd className="tabular-nums">
          {user.lastLoginAt
            ? formatDateTime(user.lastLoginAt, locale)
            : t('adminUsers', 'neverLoggedIn')}
        </dd>
      </div>
    </dl>
  );
}
