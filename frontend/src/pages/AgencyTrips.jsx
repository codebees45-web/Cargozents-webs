import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Route, Search } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import TripRow from '../components/agency/TripRow';
import useAgencyFleet, { ACTIVE_TRIP } from '../hooks/useAgencyFleet';
import { toCsv, downloadCsv } from '../utils/csv';

const FILTERS = [
  { value: 'active', labelKey: 'agency.filterActive', test: (s) => ACTIVE_TRIP.includes(s.status) },
  { value: 'delivered', labelKey: 'shipper.filterDelivered', test: (s) => s.status === 'delivered' },
  { value: 'all', labelKey: 'shipper.filterAll', test: () => true },
];

/** Every trip an agency truck has taken, current ones first. */
export default function AgencyTrips() {
  const { t } = useTranslation('common');
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const { loading, failed, reload, trips } = useAgencyFleet({ pollMs: 30000 });

  const filter = FILTERS.find((f) => f.value === params.get('status')) || FILTERS[0];
  const setFilter = (value) => setParams({ status: value }, { replace: true });

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.value, trips.filter(f.test).length])), [trips]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips
      .filter(filter.test)
      .filter((s) => !q || [s.pickup?.city, s.drop?.city, s.assignedVehicle?.registrationNumber, s.assignedDriver?.name].some((v) => v && String(v).toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [trips, filter, query]);

  const exportCsv = () =>
    downloadCsv(
      toCsv(
        ['Pickup city', 'Drop city', 'Truck', 'Driver', 'Status', 'Pickup date', 'Price (INR)'],
        visible.map((s) => [
          s.pickup?.city,
          s.drop?.city,
          s.assignedVehicle?.registrationNumber,
          s.assignedDriver?.name,
          s.status,
          s.scheduledDate ? String(s.scheduledDate).slice(0, 10) : '',
          s.finalPrice || s.estimatedPrice,
        ])
      ),
      `agency-trips-${new Date().toISOString().slice(0, 10)}.csv`
    );

  if (loading) return <SkeletonList count={4} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;
  if (trips.length === 0) return <EmptyState icon={Route} title={t('agency.noTripsTitle')} body={t('agency.noTripsBody')} />;

  return (
    <div className="mx-auto max-w-2xl">
      <div role="group" aria-label={t('shipper.filterLabel')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter.value === f.value}
            onClick={() => setFilter(f.value)}
            className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              filter.value === f.value ? 'border-primary bg-primary text-background' : 'border-primary/15 text-primary hover:border-primary/40'
            }`}
          >
            {t(f.labelKey)} ({counts[f.value]})
          </button>
        ))}
      </div>

      <div className="mt-4 flex gap-2">
        <label htmlFor="trip-search" className="sr-only">
          {t('agency.searchTrips')}
        </label>
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="trip-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('agency.searchTrips')}
            className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-10 pr-4 text-base text-primary outline-none placeholder:text-muted focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={!visible.length}
          className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Download className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">{t('shipper.exportCsv')}</span>
          <span className="sr-only sm:hidden">{t('shipper.exportCsv')}</span>
        </button>
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t('shipper.noMatch')}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((s) => (
            <li key={s._id}>
              <TripRow trip={s} highlight={ACTIVE_TRIP.includes(s.status)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
