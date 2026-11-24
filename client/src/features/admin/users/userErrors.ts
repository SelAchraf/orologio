import { useT } from '@/lib/i18n';

/** Minimum length of every password, as the server's `passwordPolicy` (D-013, D-040). */
export const PASSWORD_MIN = 12;

/** Localized messages for the users API error codes (D-040, D-041, D-042), for `useAction`'s `codes`. */
export function useUserErrorCodes(): Record<string, string> {
  const t = useT();
  return {
    USERNAME_TAKEN: t('adminUsers', 'errUsernameTaken'),
    PHONE_TAKEN: t('adminUsers', 'errPhoneTaken'),
    EMAIL_TAKEN: t('adminUsers', 'errEmailTaken'),
    ROLE_NOT_ALLOWED: t('adminUsers', 'errRoleNotAllowed'),
    SUPER_ADMIN_PROTECTED: t('adminUsers', 'errSuperAdminProtected'),
    SELF_CHANGE: t('adminUsers', 'errSelfChange'),
    USER_HAS_HISTORY: t('adminUsers', 'errHasHistory'),
    VALIDATION_ERROR: t('adminUsers', 'errValidation'),
  };
}
