import Skeleton from './Skeleton';

/** One number with a label. Pass `loading` instead of a fake value. */
export default function StatCard({ label, value, icon: Icon, hint, loading, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`flex min-h-[96px] w-full flex-col rounded-2xl border border-primary/10 bg-background p-4 text-left ${
        onClick ? 'transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary' : ''
      }`}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-muted">
        {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {label}
      </span>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-20" />
      ) : (
        <span className="mt-1 font-display text-2xl font-bold text-primary">{value ?? '—'}</span>
      )}
      {hint && !loading && <span className="mt-1 text-xs text-muted">{hint}</span>}
    </Tag>
  );
}
