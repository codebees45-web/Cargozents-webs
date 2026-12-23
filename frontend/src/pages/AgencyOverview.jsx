import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, ChevronRight, ShieldAlert, Truck, UserPlus, UserRound, Wifi, Route } from 'lucide-react';
import StatCard from '../components/ui/StatCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import TripRow from '../components/agency/TripRow';
import useAgencyFleet, { truckBlocker } from '../hooks/useAgencyFleet';

const money = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

function TaskRow({ to, icon: Icon, title, body }) {
  return (
    <Link
      to={to}
      className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-primary/10 bg-background p-4 transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-primary">{title}</span>
        {body && <span className="block text-sm text-muted">{body}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}

/** Agency home: what is on the road, what can take loads, what needs fixing. */
export default function AgencyOverview() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const { loading, failed, reload, trucks, drivers, trips, activeTripByTruck } = useAgencyFleet();

  const onTrip = trucks.filter((tr) => activeTripByTruck.has(String(tr._id)));
  const ready = trucks.filter((tr) => !truckBlocker(tr) && !activeTripByTruck.has(String(tr._id)));
  const online = drivers.filter((d) => d.isApproved && !d.isSuspended && d.driverProfile?.isAvailable);
  const delivered = trips.filter((s) => s.status === 'delivered');
  const earned = delivered.reduce((sum, s) => sum + (Number(s.finalPrice) || 0), 0);
  const activeTrips = trips.filter((s) => activeTripByTruck.get(String(s.assignedVehicle?._id || s.assignedVehicle))?._id === s._id);

  const tasks = [
    ...trucks
      .filter((tr) => truckBlocker(tr) === 'noDriver')
      .map((tr) => ({ key: `d-${tr._id}`, to: '/agency/fleet', icon: UserPlus, title: t('agency.taskNoDriver', { reg: tr.registrationNumber }), body: t('agency.taskNoDriverBody') })),
    ...trucks
      .filter((tr) => truckBlocker(tr) === 'unverified')
      .map((tr) => ({ key: `v-${tr._id}`, to: '/agency/fleet', icon: ShieldAlert, title: t('agency.taskUnverified', { reg: tr.registrationNumber }), body: t('agency.taskUnverifiedBody') })),
    ...drivers
      .filter((d) => !d.isApproved && !d.isSuspended)
      .map((d) => ({ key: `a-${d._id}`, to: '/agency/drivers', icon: UserRound, title: t('agency.taskDriverPending', { name: d.name }), body: t('agency.taskDriverPendingBody') })),
  ];

  if (loading) return <SkeletonList count={3} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className="grid grid-cols-3 gap-3">
        <StatCard label={t('agency.statOnTrip')} value={onTrip.length} icon={Route} onClick={() => navigate('/agency/trips')} />
        <StatCard label={t('agency.statReady')} value={ready.length} icon={Truck} onClick={() => navigate('/agency/fleet')} />
        <StatCard label={t('agency.statOnline')} value={online.length} icon={Wifi} onClick={() => navigate('/agency/drivers')} />
      </div>

      {trucks.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-primary/15 p-6 text-center">
          <h2 className="font-display text-lg font-semibold text-primary">{t('agency.startTitle')}</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{t('agency.startBody')}</p>
        </section>
      ) : (
        <section aria-labelledby="agency-todo">
          <h2 id="agency-todo" className="font-display text-lg font-semibold text-primary">
            {t('shipper.needsYou')}
          </h2>
          {tasks.length === 0 ? (
            <p className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-primary/15 p-4 text-sm text-muted">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              {t('agency.allReady')}
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {tasks.slice(0, 6).map(({ key, ...task }) => (
                <li key={key}>
                  <TaskRow {...task} />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {activeTrips.length > 0 && (
        <section aria-labelledby="agency-road">
          <h2 id="agency-road" className="font-display text-lg font-semibold text-primary">
            {t('agency.onTheRoad')}
          </h2>
          <ul className="mt-3 space-y-3">
            {activeTrips.slice(0, 5).map((s) => (
              <li key={s._id}>
                <TripRow trip={s} highlight />
              </li>
            ))}
          </ul>
          <Link to="/agency/trips" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline">
            {t('agency.allTrips')}
          </Link>
        </section>
      )}

      {delivered.length > 0 && (
        <p className="rounded-2xl border border-primary/10 bg-background p-4 text-sm text-muted">
          {t('agency.earned', { count: delivered.length, amount: money(earned) })}
        </p>
      )}

      <StickyActionBar
        keepTabs
        primary={trucks.length === 0 ? { label: t('agency.addTruck'), onClick: () => navigate('/agency/fleet?add=1') } : { label: t('agency.openMap'), onClick: () => navigate('/agency/fleet/map') }}
      />
    </div>
  );
}
