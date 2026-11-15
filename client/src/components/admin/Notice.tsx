export function Notice({
  kind,
  children,
}: {
  kind: 'success' | 'error' | 'info';
  children: React.ReactNode;
}) {
  const tone =
    kind === 'success'
      ? 'border-success/40 text-success'
      : kind === 'error'
        ? 'border-danger/40 text-danger'
        : 'border-line text-muted';
  return (
    <p
      className={`border bg-white px-4 py-3 text-sm ${tone}`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}
