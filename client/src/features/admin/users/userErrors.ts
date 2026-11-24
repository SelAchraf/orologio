import { useT } from '@/lib/i18n';

/** Minimum length of every password, as the server's `passwordPolicy` (D-013, D-040). */
export const PASSWORD_MIN = 12;

/** Localized messages for the users API error codes (D-040), for `useAction`'s `codes`. */
export function useUserErrorCodes(): Record<string, string> {
  const t = useT();
  return {
    EMAIL_TAKEN: t('adminUsers', 'errEmailTaken'),
    LAST_ADMIN: t('adminUsers', 'errLastAdmin'),
    SELF_CHANGE: t('adminUsers', 'errSelfChange'),
    USER_HAS_HISTORY: t('adminUsers', 'errHasHistory'),
    VALIDATION_ERROR: t('adminUsers', 'errValidation'),
  };
}
