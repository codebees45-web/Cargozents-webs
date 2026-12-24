import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ChevronRight, Info, Truck } from 'lucide-react';
import { SkeletonText } from '../ui/Skeleton';
import { useTruckTypeLabel } from '../agency/TruckCard';

/** What pre-booking is, in plain words, for customers. */
export function PrebookHowItWorks() {
  const { t } = useTranslation('common');
  return (
    <div className="mb-5 flex items-start gap-3 rounded-2xl bg-secondary p-4">
      <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-primary">{t('prebook.howTitle')}</h2>
        <p className="mt-1 text-sm text-primary">{t('prebook.howBody')}</p>
      </div>
    </div>
  );
}

/**
 * One waiting job and the trucks finishing a trip near its pickup.
 * `check` comes from usePrebookChecks; `prebooked` means a truck is already
 * booked to take it after its current trip.
 */
export default function PrebookJobCard({ title, meta, badge, check, prebooked, to }) {
  const { t } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const trips = check?.trips || [];

  let body;
  if (prebooked) {
    body = (
      <p className="flex items-start gap-2 text-sm font-medium text-primary">
        <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {t('prebook.prebooked')}
      </p>
    );
  } else if (!check || (check.loading && !check.trips)) {
    body = (
      <div role="status">
        <span className="sr-only">{t('prebook.checking')}</span>
        <SkeletonText lines={2} />
      </div>
    );
  } else if (check.failed && !check.trips) {
    body = <p className="text-sm text-primary">{t('prebook.checkFailed')}</p>;
  } else if (trips.length === 0) {
    body = <p className="text-sm text-muted">{t('prebook.noneNearby')}</p>;
  } else {
    body = (
      <div>
        <p className="text-sm font-semibold text-primary">{t('prebook.nearby', { count: trips.length })}</p>
        <ul className="mt-2 space-y-2">
          {trips.map((m, i) => (
            <li key={i} className="flex items-start gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-primary">
              <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('prebook.tripLine', { type: typeLabel(m.vehicleType), city: m.dropCity || '—', km: m.distanceFromDropToPickupKm })}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <li className="rounded-2xl border border-primary/10 bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-semibold text-primary">{title}</h3>
          {meta && <p className="mt-0.5 text-sm text-muted">{meta}</p>}
        </div>
        {badge}
      </div>
      <div className="mt-3">{body}</div>
      {to && (
        <Link
          to={to}
          className="mt-3 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4"
        >
          {t('prebook.openShipment')}
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}
