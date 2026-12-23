/** Placeholder block shown while content loads. Decorative only. */
export default function Skeleton({ className = 'h-4 w-full' }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-primary/10 motion-reduce:animate-none ${className}`} />;
}

/** A few stacked lines, the last one shorter. */
export function SkeletonText({ lines = 3, className = '' }) {
  return (
    <div aria-hidden="true" className={`space-y-2 ${className}`}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/** Card-shaped placeholder for lists. Announces loading once for screen readers. */
export function SkeletonList({ count = 3, label }) {
  return (
    <div role="status" aria-live="polite" className="space-y-3">
      {label && <span className="sr-only">{label}</span>}
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-primary/10 bg-background p-4">
          <Skeleton className="mb-3 h-5 w-1/2" />
          <SkeletonText lines={2} />
        </div>
      ))}
    </div>
  );
}
