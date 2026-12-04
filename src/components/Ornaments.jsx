/** Minimal shared bits: a soft divider and a simple loader. */
export function Divider({ className = '' }) {
  return <div className={`mx-auto h-px w-16 bg-peach-300 ${className}`} aria-hidden="true" />;
}

export function Loader({ label = 'Please wait…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24" role="status">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-peach-100 border-t-peach-500" />
      <p className="text-ink-500">{label}</p>
    </div>
  );
}
