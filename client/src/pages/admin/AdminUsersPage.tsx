import {
  Form,
  Link,
  useLoaderData,
  useNavigation,
  useRouteLoaderData,
  useSearchParams,
} from 'react-router';
import { KeyRound } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/dates';
import { adminPaths } from '@/lib/paths';
import { usePageMeta } from '@/hooks/usePageMeta';
import type { PageMeta } from '@/types/catalog';
import type { AdminUserRow } from '@/types/admin';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Input, Label, Select } from '@/components/ui/Field';
import { Pagination } from '@/features/catalog/Pagination';
import { FlashNotice } from '@/features/admin/AdminFormPage';
import type { AdminLayoutData } from '@/features/admin/AdminLayout';
import { RoleWithNote, UserStatus } from '@/features/admin/users/UserBadges';

export interface AdminUsersData {
  users: AdminUserRow[];
  meta: PageMeta;
}

/**
 * Staff accounts (D-040, D-042): the super admin, admins and sellers, with search, role and status
 * filters in the URL. Rows the signed-in user cannot manage open read-only.
 */
export function AdminUsersPage() {
  const { users, meta } = useLoaderData() as AdminUsersData;
  const { user: me } = useRouteLoaderData('admin') as AdminLayoutData;
  const [params] = useSearchParams();
  const navigation = useNavigation();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminUsers', 'title'));
  // Filtering or paging reloads this route; keep the old rows visible but dimmed meanwhile.
  const loading =
    navigation.state === 'loading' && navigation.location.pathname === adminPaths.users(locale);
  const filtered = Boolean(params.get('search') || params.get('role') || params.get('status'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">{t('adminUsers', 'title')}</h1>
        <ButtonLink to={adminPaths.userNew(locale)}>{t('adminUsers', 'newUser')}</ButtonLink>
      </div>
      <p className="max-w-3xl text-sm text-muted">{t('adminUsers', 'hint')}</p>

      <FlashNotice />

      <Form method="get" className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Label htmlFor="search">{t('adminUsers', 'search')}</Label>
          <Input
            id="search"
            name="search"
            type="search"
            defaultValue={params.get('search') ?? ''}
            placeholder={t('adminUsers', 'searchPlaceholder')}
            maxLength={100}
          />
        </div>
        <div>
          <Label htmlFor="role">{t('adminUsers', 'role')}</Label>
          <Select id="role" name="role" defaultValue={params.get('role') ?? ''}>
            <option value="">{t('adminUsers', 'all')}</option>
            <option value="SUPER_ADMIN">{t('adminUsers', 'role_SUPER_ADMIN')}</option>
            <option value="ADMIN">{t('adminUsers', 'role_ADMIN')}</option>
            <option value="SELLER">{t('adminUsers', 'role_SELLER')}</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="status">{t('adminUsers', 'status')}</Label>
          <Select id="status" name="status" defaultValue={params.get('status') ?? ''}>
            <option value="">{t('adminUsers', 'all')}</option>
            <option value="active">{t('adminUsers', 'statusActive')}</option>
            <option value="inactive">{t('adminUsers', 'statusInactive')}</option>
          </Select>
        </div>
        <div className="flex items-end gap-2 sm:col-span-4">
          <Button type="submit" variant="secondary" loading={loading}>
            {t('adminUsers', 'apply')}
          </Button>
          <Link
            to={adminPaths.users(locale)}
            className="px-2 py-3 text-sm underline-offset-4 hover:underline"
          >
            {t('adminUsers', 'reset')}
          </Link>
        </div>
      </Form>

      <p className="text-sm text-muted" aria-live="polite">
        {loading ? t('admin', 'loading') : t('adminUsers', 'results', { count: meta.total })}
      </p>

      {users.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminUsers', filtered ? 'noMatch' : 'noUsers')}
        </p>
      ) : (
        <div
          className={`relative overflow-x-auto border border-line bg-white transition-opacity ${loading ? 'opacity-60' : ''}`}
          aria-busy={loading}
        >
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminUsers', 'name')}</th>
                <th className="px-4 py-3 text-start">{t('adminUsers', 'contact')}</th>
                <th className="px-4 py-3 text-start">{t('adminUsers', 'role')}</th>
                <th className="px-4 py-3 text-start">{t('adminUsers', 'status')}</th>
                <th className="px-4 py-3 text-start">{t('adminUsers', 'lastLogin')}</th>
                <th className="px-4 py-3">
                  <span className="sr-only">{t('adminUsers', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((u) => (
                <tr key={u.id} className={`hover:bg-ivory ${u.isActive ? '' : 'text-muted'}`}>
                  <td className="px-4 py-3">
                    <span className="font-medium text-charcoal">
                      {u.fullName}
                      {u.id === me.id && (
                        <span className="ms-1.5 text-xs font-normal text-muted">
                          {t('adminUsers', 'you')}
                        </span>
                      )}
                    </span>
                    {/* Inline LTR spans keep Latin values readable and aligned to the start in Arabic. */}
                    <span className="block text-xs text-muted">
                      <span dir="ltr">{u.username}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="block tabular-nums">
                      {u.phoneMissing ? (
                        <span className="text-warning">{t('adminUsers', 'phonePending')}</span>
                      ) : (
                        <span dir="ltr">{u.phone}</span>
                      )}
                    </span>
                    <span className="block text-xs text-muted">
                      {u.email ? <span dir="ltr">{u.email}</span> : t('admin', 'none')}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <RoleWithNote role={u.role} />
                  </td>
                  <td className="px-4 py-3">
                    <UserStatus active={u.isActive} />
                    {u.mustChangePassword && (
                      <span className="mt-1 flex items-center gap-1.5 text-xs whitespace-nowrap text-warning">
                        <KeyRound className="size-3.5 shrink-0" aria-hidden="true" />
                        {t('adminUsers', 'passwordPending')}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                    {u.lastLoginAt
                      ? formatDateTime(u.lastLoginAt, locale)
                      : t('adminUsers', 'neverLoggedIn')}
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Link
                      to={adminPaths.user(locale, u.id)}
                      className="underline underline-offset-4 hover:text-forest"
                      aria-label={t('adminUsers', u.canManage ? 'editNamed' : 'viewNamed', {
                        name: u.fullName,
                      })}
                    >
                      {t('adminUsers', u.canManage ? 'edit' : 'view')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination meta={meta} />
    </div>
  );
}
