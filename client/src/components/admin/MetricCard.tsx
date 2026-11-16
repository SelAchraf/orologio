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
      <p className="text-sm font-semibold text-forest">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-forest tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}
