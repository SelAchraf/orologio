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
    <div className="border border-t-2 border-line border-t-champagne bg-white p-5 sm:p-6">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-3 text-[1.75rem] leading-none font-semibold text-forest tabular-nums">
        {value}
      </p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
      {children}
    </div>
  );
}
