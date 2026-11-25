import type { InputHTMLAttributes } from 'react';
import { Input, Label } from '@/components/ui/Field';
import { PhoneInput } from '@/components/ui/PhoneInput';

/**
 * Labelled account field with an optional hint and error under it, both tied to the input through
 * `aria-describedby`; `aria-invalid` is set while an error shows. `phone` swaps in the digits-only
 * {@link PhoneInput} (its `type`, `inputMode` and length are fixed there).
 */
export function AccountInput({
  id,
  label,
  hint,
  error,
  required,
  phone = false,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  phone?: boolean;
  label: string;
  hint?: string;
  error?: string;
}) {
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {phone ? (
        <PhoneInput
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          {...withoutPhoneFixed(input)}
        />
      ) : (
        <Input
          id={id}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={described || undefined}
          {...input}
        />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** Drops the props {@link PhoneInput} sets itself. */
function withoutPhoneFixed({
  type: _type,
  inputMode: _inputMode,
  maxLength: _maxLength,
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return rest;
}
