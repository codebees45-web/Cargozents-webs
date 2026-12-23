import { useTranslation } from 'react-i18next';
import { CheckCircle2, Loader2 } from 'lucide-react';

/**
 * One profile section with its own save button. Each section saves on its
 * own so a mistake in one never blocks the others.
 */
export default function ProfileCard({ title, description, formId, saving, saved, canSave = true, children }) {
  const { t } = useTranslation('common');
  const headingId = `${formId}-title`;
  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-primary/10 bg-background p-4 sm:p-6">
      <h2 id={headingId} className="font-display text-lg font-semibold text-primary">
        {title}
      </h2>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      <div className="mt-4">{children}</div>
      {formId && (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          {saved && (
            <span role="status" className="inline-flex items-center gap-1 text-sm text-primary">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {t('profile.saved')}
            </span>
          )}
          <button
            type="submit"
            form={formId}
            disabled={saving || !canSave}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-primary px-5 text-base font-semibold text-primary transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t('profile.save')}
          </button>
        </div>
      )}
    </section>
  );
}
