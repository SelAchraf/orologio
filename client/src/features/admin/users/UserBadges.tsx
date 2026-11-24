import { Crown } from 'lucide-react';
import { useT } from '@/lib/i18n';
import type { StaffRole } from '@/types/admin';

const TONE: Record<StaffRole, string> = {
  SUPER_ADMIN: 'border-champagne bg-forest-deep text-champagne-soft',
  ADMIN: 'border-forest bg-forest text-ivory',
  SELLER: 'border-line bg-white text-charcoal',
};

/**
 * Role pill (D-040, D-042): the super admin on deep forest with a champagne rim and a crown, an
 * administrator in forest, a seller on a plain hairline. The text carries the meaning.
 */
export function RoleBadge({ role }: { role: StaffRole }) {
  const t = useT();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE[role]}`}
    >
      {role === 'SUPER_ADMIN' && <Crown className="size-3 shrink-0" aria-hidden="true" />}
      {t('adminUsers', `role_${role}`)}
    </span>
  );
}

/**
 * The role pill, plus "Rôle non modifiable" for the super admin, whose role no request can change
 * (D-042). Used wherever an account's role is shown without a select.
 */
export function RoleWithNote({ role }: { role: StaffRole }) {
  const t = useT();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <RoleBadge role={role} />
      {role === 'SUPER_ADMIN' && (
        <span className="text-xs text-muted">{t('adminUsers', 'roleFixed')}</span>
      )}
    </span>
  );
}

/** Active or deactivated, with a colour dot; the text carries the meaning. */
export function UserStatus({ active }: { active: boolean }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={`size-2 rounded-full ${active ? 'bg-success' : 'bg-muted'}`}
        aria-hidden="true"
      />
      {t('adminUsers', active ? 'active' : 'inactive')}
    </span>
  );
}
