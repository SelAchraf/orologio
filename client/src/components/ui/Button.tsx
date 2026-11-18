import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Link } from 'react-router';

type Variant = 'primary' | 'secondary' | 'ghost' | 'accent' | 'whatsapp';

// Hover lifts the button by a pixel and a press settles it back; both are dropped under reduced motion.
const base =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border px-6 py-3 text-sm font-medium tracking-wide transition-[background-color,border-color,color,transform] duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:duration-75 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 motion-reduce:transform-none';
const variants: Record<Variant, string> = {
  primary: 'border-forest bg-forest text-ivory hover:bg-forest-deep',
  secondary: 'border-forest bg-transparent text-forest hover:bg-forest hover:text-ivory',
  ghost: 'border-transparent bg-transparent text-forest hover:bg-line/60',
  // For dark forest surfaces, where the primary button would disappear.
  accent:
    'border-champagne bg-champagne text-forest hover:border-champagne-soft hover:bg-champagne-soft',
  whatsapp: 'border-success bg-transparent text-success hover:bg-success hover:text-ivory',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary',
  loading,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={`${base} ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading && (
        <span
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

export function ButtonLink({
  to,
  variant = 'primary',
  children,
  className = '',
}: {
  to: string;
  variant?: Variant;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link to={to} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

/** A button-styled link that leaves the site (WhatsApp); always opens in a new tab. */
export function ExternalButtonLink({
  variant = 'primary',
  children,
  className = '',
  ...rest
}: AnchorHTMLAttributes<HTMLAnchorElement> & { variant?: Variant }) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={`${base} ${variants[variant]} ${className}`}
      {...rest}
    >
      {children}
    </a>
  );
}
