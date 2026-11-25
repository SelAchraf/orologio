import type { InputHTMLAttributes, Ref } from 'react';
import { sanitizePhone } from '@/lib/phone';
import { Input } from './Field';

/**
 * A phone field that accepts only digits, 10 at most (`PHONE_MAX_DIGITS`): letters, spaces and
 * symbols are dropped as they are typed or pasted. Works controlled (`value` + `onChange`, which receives the cleaned
 * value) or uncontrolled. The full Algerian format check stays in the form/server validation.
 */
export function PhoneInput({
  onChange,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'inputMode' | 'maxLength'> & {
  ref?: Ref<HTMLInputElement>;
}) {
  return (
    <Input
      dir="ltr"
      {...rest}
      type="tel"
      inputMode="numeric"
      // No native maxLength: it would cut a pasted "05 50 12 34 56" before the spaces are removed.
      onChange={(e) => {
        const el = e.currentTarget;
        const raw = el.value;
        const clean = sanitizePhone(raw);
        if (clean !== raw) {
          // Keep the caret where the user was typing rather than jumping to the end.
          const caret = sanitizePhone(raw.slice(0, el.selectionStart ?? raw.length)).length;
          el.value = clean;
          el.setSelectionRange(caret, caret);
        }
        onChange?.(e);
      }}
    />
  );
}
