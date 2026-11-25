import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

// 16px on phones so iOS Safari does not zoom the page when a field takes focus.
// One height for every single-line control so fields, selects and buttons line up in a row.
// A `readOnly` field looks like a disabled one but stays focusable and selectable (it can be copied).
const control =
  'min-h-11 w-full border border-line bg-white px-3.5 py-2.5 text-base text-charcoal transition-colors duration-200 placeholder:text-muted hover:border-charcoal/30 focus-visible:border-forest disabled:cursor-not-allowed disabled:bg-ivory disabled:text-muted sm:text-sm [&[readonly]]:cursor-default [&[readonly]]:bg-ivory [&[readonly]]:text-muted [&[readonly]]:hover:border-line';

/** `required` only adds the visual marker; the control's own `required` attribute is what screen readers announce. */
export function Label({
  htmlFor,
  required,
  children,
}: {
  htmlFor: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-charcoal">
      {children}
      {required && (
        <span className="ms-0.5 text-danger" aria-hidden="true">
          *
        </span>
      )}
    </label>
  );
}

export function Input({
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { ref?: Ref<HTMLInputElement> }) {
  return <input className={`${control} ${className}`} {...rest} />;
}

export function Textarea({ className = '', ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${control} ${className}`} {...rest} />;
}

export function Select({
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${control} ${className}`} {...rest}>
      {children}
    </select>
  );
}

export function Checkbox({
  id,
  label,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm has-disabled:cursor-not-allowed has-disabled:text-muted"
    >
      <input id={id} type="checkbox" className="size-4.5 shrink-0 accent-forest" {...rest} />
      {label}
    </label>
  );
}
