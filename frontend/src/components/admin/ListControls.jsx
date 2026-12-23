import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';

/**
 * Search box, filter chips and sort for an admin list. Every part is
 * optional; leave a prop out to hide that control.
 */
export default function ListControls({ search, onSearch, searchLabel, filters, filter, onFilter, filterLabel, sorts, sort, onSort }) {
  const { t } = useTranslation('common');
  const id = useId();

  return (
    <div className="space-y-3">
      {filters && (
        <div role="group" aria-label={filterLabel || t('admin.filter')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {filters.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={filter === f.value}
              onClick={() => onFilter(f.value)}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                filter === f.value ? 'border-primary bg-primary text-background' : 'border-primary/20 text-primary hover:bg-secondary'
              }`}
            >
              {f.label}
              {typeof f.count === 'number' && (
                <span className={`rounded-full px-2 text-xs ${filter === f.value ? 'bg-background text-primary' : 'bg-secondary text-primary'}`}>{f.count}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {(onSearch || sorts) && (
        <div className="flex flex-col gap-3 sm:flex-row">
          {onSearch && (
            <div className="relative flex-1">
              <label htmlFor={`${id}-q`} className="sr-only">
                {searchLabel}
              </label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id={`${id}-q`}
                type="search"
                value={search}
                onChange={(e) => onSearch(e.target.value)}
                placeholder={searchLabel}
                className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-12 pr-4 text-base text-primary outline-none focus:border-primary"
              />
            </div>
          )}
          {sorts && (
            <div className="flex items-center gap-2">
              <label htmlFor={`${id}-sort`} className="shrink-0 text-sm font-medium text-primary">
                {t('admin.sortBy')}
              </label>
              <select
                id={`${id}-sort`}
                value={sort}
                onChange={(e) => onSort(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background px-3 text-base text-primary outline-none focus:border-primary sm:w-auto"
              >
                {sorts.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
