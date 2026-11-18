import type { ReactNode } from 'react';
import type { FieldErrors } from './fieldErrors';

/** Inline message under a field, referenced by `fieldA11y` as `<id>-error`. */
export function FieldError({ errors, id }: { errors: FieldErrors | undefined; id: string }) {
  const error = errors?.[id];
  if (!error) return null;
  return (
    <p id={`${id}-error`} className="mt-1 text-sm text-danger">
      {error}
    </p>
  );
}

export function FieldHint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1 text-xs text-muted">
      {children}
    </p>
  );
}
