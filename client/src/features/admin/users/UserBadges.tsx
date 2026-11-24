import { useT } from '@/lib/i18n';
import type { StaffRole } from '@/types/admin';

/** Role pill: an administrator in forest, a seller on a plain hairline (D-040). */
export function RoleBadge({ role }: { role: StaffRole }) {
  const t = useT();
  const tone =
    role === 'ADMIN' ? 'border-forest bg-forest text-ivory' : 'border-line bg-white text-charcoal';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${tone}`}
    >
      {t('adminUsers', `role_${role}`)}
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
