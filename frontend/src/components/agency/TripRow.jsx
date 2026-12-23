import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, MapPin, Truck } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import { ACTIVE_TRIP } from '../../hooks/useAgencyFleet';

const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || null;

/**
 * One trip run by an agency truck. Trips under way open the fleet map on
 * their truck; finished ones are plain rows.
 */
export default function TripRow({ trip: s, highlight = false }) {
  const { t, i18n } = useTranslation('common');
  const active = ACTIVE_TRIP.includes(s.status);
  const truckId = idOf(s.assignedVehicle);
  const price = s.finalPrice || s.estimatedPrice;
  const when = s.scheduledDate
    ? new Date(s.scheduledDate).toLocaleDateString(i18n.language === 'en' ? 'en-IN' : i18n.language, { day: 'numeric', month: 'short' })
    : '';
  const meta = [s.assignedVehicle?.registrationNumber, s.assignedDriver?.name, when].filter(Boolean).join(' · ');

  const body = (
    <>
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        <Truck className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-primary">
          {s.pickup?.city || '—'} → {s.drop?.city || '—'}
        </span>
        {meta && <span className="mt-0.5 block truncate text-sm text-muted">{meta}</span>}
        <span className="mt-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={s.status} />
          {active && truckId && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {t('agency.seeOnMap')}
            </span>
          )}
        </span>
      </span>
      {price ? <span className="shrink-0 font-display text-base font-bold text-primary">₹{Number(price).toLocaleString('en-IN')}</span> : null}
    </>
  );

  const cls = `flex min-h-[72px] items-center gap-3 rounded-2xl bg-background p-4 ${highlight ? 'border-2 border-accent' : 'border border-primary/10'}`;

  if (active && truckId) {
    return (
      <Link
        to={`/agency/fleet/map?truck=${truckId}`}
        className={`${cls} transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary`}
      >
        {body}
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}
