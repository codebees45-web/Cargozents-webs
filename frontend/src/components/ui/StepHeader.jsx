import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';

/**
 * Title and progress for one step of a flow. When the step changes it
 * scrolls to the top and moves focus to the heading.
 */
export default function StepHeader({ step, total, title, subtitle, onBack }) {
  const { t } = useTranslation('common');
  const headingRef = useRef(null);

  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  const pct = total > 0 ? Math.round((step / total) * 100) : 0;

  return (
    <div className="mb-5">
      <div className="flex items-center gap-2">
        {onBack && step > 1 && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('ui.back')}
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t('ui.stepOf', { step, total })}</p>
      </div>

      <div
        className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
        aria-label={t('ui.stepOf', { step, total })}
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>

      <h1 ref={headingRef} tabIndex={-1} className="mt-4 font-display text-xl font-bold text-primary outline-none sm:text-2xl">
        {title}
      </h1>
      {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
    </div>
  );
}
