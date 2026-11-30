import { useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { useT } from '@/lib/i18n';
import { ApiError } from '@/services/api';
import type { AdminUser, ProfileInput } from '@/types/admin';
import { RequiredLegend } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';
import { text } from '@/features/admin/catalog/form';
import { AccountInput } from './AccountInput';
import { TAKEN_FIELD, validateAccountFields, type AccountField } from './accountFields';
import { useUserErrorCodes } from './userErrors';

type ProfileField = 'fullName' | 'phone' | 'email';

/**
 * The signed-in user's own name, phone and contact email (D-041), checked in the browser first
 * (checkout phone rule, email shape), then sent; a PHONE_TAKEN or EMAIL_TAKEN answer is shown under
 * its field. `fields` limits the form (the account setup screen asks only for the phone).
 * `showUsername` adds the username as a read-only field: it has no `name`, so it is never sent and
 * never makes the form dirty.
 */
export function ProfileForm({
  ref,
  user,
  idPrefix,
  fields = ['fullName', 'phone', 'email'],
  showUsername = false,
  onSave,
  onSaved,
  onChange,
  footer,
}: {
  ref?: Ref<HTMLFormElement>;
  user: AdminUser;
  idPrefix: string;
  fields?: ProfileField[];
  showUsername?: boolean;
  onSave: (input: ProfileInput) => Promise<AdminUser>;
  onSaved: (user: AdminUser) => void;
  onChange?: () => void;
  /** Submit button(s); gets the busy flag. */
  footer: (busy: boolean) => ReactNode;
}) {
  const t = useT();
  const codes = useUserErrorCodes();
  const { msg, busy, run } = useAction();
  const [errors, setErrors] = useState<Partial<Record<AccountField, string>>>({});
  const id = (name: string) => `${idPrefix}-${name}`;
  const has = (field: ProfileField) => fields.includes(field);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const input: ProfileInput = {
      ...(has('fullName') ? { fullName: text(form, 'fullName') } : {}),
      ...(has('phone') ? { phone: text(form, 'phone') } : {}),
      ...(has('email') ? { email: text(form, 'email') || null } : {}),
    };
    const found = validateAccountFields({
      ...(has('phone') ? { phone: input.phone } : {}),
      ...(has('email') ? { email: input.email ?? '' } : {}),
    });
    const keys = Object.keys(found) as AccountField[];
    setErrors(Object.fromEntries(keys.map((k) => [k, t('adminUsers', found[k]!)])));
    if (keys.length) {
      formEl.querySelector<HTMLInputElement>(`[name="${keys[0]}"]`)?.focus();
      return;
    }
    let updated: AdminUser | undefined;
    const ok = await run(
      async () => {
        try {
          updated = await onSave(input);
        } catch (err) {
          const field = err instanceof ApiError ? TAKEN_FIELD[err.code] : undefined;
          if (field && err instanceof ApiError) setErrors({ [field]: codes[err.code] });
          throw err;
        }
      },
      { error: t('admin', 'saveError'), codes },
    );
    if (ok && updated) onSaved(updated);
  }

  return (
    <form
      ref={ref}
      onSubmit={onSubmit}
      onInput={onChange}
      className={`grid max-w-3xl gap-4 ${fields.length > 1 ? 'sm:grid-cols-2' : ''}`}
    >
      {(has('fullName') || has('phone')) && <RequiredLegend className="sm:col-span-full" />}
      {showUsername && (
        <AccountInput
          id={id('username')}
          label={t('adminUsers', 'username')}
          value={user.username}
          readOnly
          dir="ltr"
        />
      )}
      {has('fullName') && (
        <AccountInput
          id={id('fullName')}
          name="fullName"
          label={t('adminUsers', 'fullName')}
          defaultValue={user.fullName}
          required
          maxLength={120}
          autoComplete="name"
        />
      )}
      {has('phone') && (
        <AccountInput
          id={id('phone')}
          name="phone"
          phone
          dir="ltr"
          label={t('adminUsers', 'phone')}
          error={errors.phone}
          defaultValue={user.phoneMissing ? '' : user.phone}
          required
          autoComplete="tel"
        />
      )}
      {has('email') && (
        <AccountInput
          id={id('email')}
          name="email"
          type="text"
          inputMode="email"
          dir="ltr"
          label={t('adminUsers', 'emailOptional')}
          error={errors.email}
          defaultValue={user.email ?? ''}
          maxLength={254}
          autoComplete="email"
        />
      )}
      {msg?.kind === 'error' && (
        <div className="sm:col-span-full">
          <Notice kind="error">{msg.text}</Notice>
        </div>
      )}
      <div className="sm:col-span-full">{footer(busy)}</div>
    </form>
  );
}
