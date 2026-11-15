import type { ReactNode } from 'react';

export function MetricCard({
  label,
  value,
  hint,
  children,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <div className="border border-line bg-white p-5">
      <p className="text-xs font-medium tracking-widest text-muted uppercase">{label}</p>
      <p className="mt-2 font-display text-3xl text-forest tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}
