const EmptyState = ({ title, body, actionLabel, onAction, icon: Icon }) => {
  return (
    <div className="rounded-2xl border border-dashed border-primary/15 px-6 py-12 text-center sm:px-8 sm:py-14">
      {Icon && <Icon className="mx-auto mb-3 h-8 w-8 text-muted" aria-hidden="true" />}
      <h3 className="font-display text-base font-semibold text-primary">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{body}</p>
      {actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex min-h-[48px] items-center rounded-xl bg-accent px-5 text-base font-semibold text-navy transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
