import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, CircleAlert, Route } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useAgencyFleet, { truckBlocker } from '../hooks/useAgencyFleet';

const ON_THE_ROAD = ['accepted', 'picked_up', 'in_transit'];
const idOf = (v) => String((v && typeof v === 'object' ? v._id : v) || '');

/**
 * Pre-booking for an agency: a truck on a trip can be offered its next load
 * when that load starts near where the current trip ends. This screen says
 * which trucks are on the road and whether each one can be offered a next
 * load, using the same rules as the server's matching.
 */
export default function AgencyPrebooking() {
  const { t } = useTranslation('common');
  const { loading, failed, reload, trucks, drivers, activeTripByTruck } = useAgencyFleet();

  if (loading) return <SkeletonList count={3} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;

  const driverById = new Map(drivers.map((d) => [String(d._id), d]));
  const onRoad = trucks
    .map((truck) => ({ truck, trip: activeTripByTruck.get(String(truck._id)) }))
    .filter(({ trip }) => trip && ON_THE_ROAD.includes(trip.status));

  // Why the server would skip this truck for a next load, or null.
  const reasonOf = (truck) => {
    const blocker = truckBlocker(truck);
    if (blocker) return t(`agency.blocker_${blocker}`);
    const driver = driverById.get(idOf(truck.driver));
    if (!driver || driver.isSuspended || !driver.isApproved) return t('agency.prebookDriverNotApproved');
    if (!driver.driverProfile?.isAvailable) return t('agency.prebookDriverOffline');
    return null;
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <p className="text-base text-primary">{t('agency.prebookExplain')}</p>

      {onRoad.length === 0 ? (
        <EmptyState icon={Route} title={t('agency.prebookNoneTitle')} body={t('agency.prebookNoneBody')} />
      ) : (
        <ul className="space-y-3">
          {onRoad.map(({ truck, trip }) => {
            const reason = reasonOf(truck);
            const Icon = reason ? CircleAlert : CheckCircle2;
            return (
              <li key={truck._id} className="rounded-2xl border border-primary/10 bg-background p-4">
                <h3 className="font-display text-lg font-bold text-primary">{truck.registrationNumber}</h3>
                <p className="text-sm text-muted">{t('agency.finishesIn', { city: trip.drop?.city || '—' })}</p>
                <p className="mt-2 flex items-start gap-2 text-sm font-medium text-primary">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {reason || t('agency.prebookEligible')}
                </p>
                <Link
                  to={`/agency/fleet/map?truck=${truck._id}`}
                  className="mt-3 inline-flex min-h-[44px] items-center rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
                >
                  {t('agency.seeOnMap')}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
