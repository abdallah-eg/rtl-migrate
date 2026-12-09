export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'danger'; children: React.ReactNode }) {
  return (
    <span
      className={
        tone === 'danger'
          ? 'inline-flex rounded-l-full bg-rose-100 px-2 py-0.5 text-rose-700'
          : 'inline-flex rounded-r-full bg-slate-100 px-2 py-0.5 text-slate-700'
      }
      style={{ paddingLeft: 6, paddingRight: 6, float: 'left' }}
    >
      {children}
    </span>
  );
}
