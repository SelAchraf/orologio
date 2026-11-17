import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';

// 16px on phones so iOS Safari does not zoom the page when a field takes focus.
// One height for every single-line control so fields, selects and buttons line up in a row.
const control =
  'min-h-11 w-full border border-line bg-white px-3.5 py-2.5 text-base text-charcoal transition-colors duration-200 placeholder:text-muted hover:border-charcoal/30 focus-visible:border-forest disabled:cursor-not-allowed disabled:bg-ivory disabled:text-muted sm:text-sm';

export function Label({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-charcoal">
      {children}
    </label>
  );
}

export function Input({ className = '', ...rest }: InputHTMLAttributes<HTMLInputElement>) {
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
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm">
      <input id={id} type="checkbox" className="size-[1.125rem] shrink-0 accent-forest" {...rest} />
      {label}
    </label>
  );
}
