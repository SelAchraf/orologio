/** Inline error messages for admin forms, keyed by field id. */
export type FieldErrors = Record<string, string>;

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isControl(el: Element): el is Control {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  );
}

/**
 * Runs the browser's own constraint checks (required, pattern, min/max…) on every control of the
 * form, including controls attached with the `form` attribute, and returns one message per invalid
 * field. The rules stay in the markup; only where the message is shown changes.
 */
export function collectFieldErrors(form: HTMLFormElement, message: (el: Control) => string) {
  const errors: FieldErrors = {};
  let first: Control | null = null;
  for (const el of Array.from(form.elements)) {
    if (!isControl(el) || !el.id || !el.willValidate || el.validity.valid) continue;
    errors[el.id] = message(el);
    first ??= el;
  }
  return { errors, first };
}

/** aria props tying a control to its hint and its error message. */
export function fieldA11y(errors: FieldErrors | undefined, id: string, hintId?: string) {
  const error = errors?.[id];
  const describedBy = [hintId, error ? `${id}-error` : undefined].filter(Boolean).join(' ');
  return {
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy || undefined,
  } as const;
}
