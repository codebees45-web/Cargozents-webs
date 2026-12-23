/**
 * A labelled text input with its error directly under it. Inputs are 16px
 * so phones don't zoom in, and at least 48px tall.
 */
export default function Field({ id, label, hint, error, className = '', inputClassName = '', ...inputProps }) {
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-primary">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1 min-h-[48px] w-full rounded-xl border bg-background px-4 text-base text-primary outline-none transition focus:border-primary ${
          error ? 'border-danger' : 'border-primary/15'
        } ${inputClassName}`}
        {...inputProps}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
