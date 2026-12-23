import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** "21–40 of 132" with previous and next buttons. Hidden when one page holds everything. */
export default function Pager({ page, pages, total, pageSize, onPage }) {
  const { t } = useTranslation('common');
  if (!total || pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn =
    'inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

  return (
    <nav aria-label={t('admin.pages')} className="mt-4 flex items-center justify-between gap-3">
      <p className="text-sm text-muted" aria-live="polite">
        {t('admin.showing', { from, to, total })}
      </p>
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={() => onPage(page - 1)} disabled={page <= 1}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {t('admin.prev')}
        </button>
        <button type="button" className={btn} onClick={() => onPage(page + 1)} disabled={page >= pages}>
          {t('admin.next')}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
