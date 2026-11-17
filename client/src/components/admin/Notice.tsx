export function Notice({
  kind,
  children,
}: {
  kind: 'success' | 'error' | 'info';
  children: React.ReactNode;
}) {
  const tone =
    kind === 'success'
      ? 'border-success/40 border-s-success text-success'
      : kind === 'error'
        ? 'border-danger/40 border-s-danger text-danger'
        : 'border-line text-muted';
  return (
    <p
      className={`border border-s-2 bg-white px-4 py-3 text-sm ${tone}`}
      role={kind === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}
