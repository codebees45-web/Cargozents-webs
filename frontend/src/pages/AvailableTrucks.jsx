import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { List, Map as MapIcon, Truck } from 'lucide-react';
import EmptyState from '../components/common/EmptyState';
import AddTruckSheet, { TruckPapersSheet } from '../components/agency/AddTruckSheet';
import BottomSheet from '../components/ui/BottomSheet';
import StickyActionBar from '../components/ui/StickyActionBar';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import TruckCard from '../components/agency/TruckCard';
import useAgencyFleet from '../hooks/useAgencyFleet';
import { addAgencyTruck, updateAgencyTruck, deleteAgencyTruck, assignAgencyTruckDriver } from '../services/agencyService';
import { flash } from '../utils/flash';

/** List | Map switch shared by the two fleet screens. */
export function FleetViewSwitch({ current }) {
  const { t } = useTranslation('common');
  const item = (to, key, Icon, label) => (
    <Link
      to={to}
      aria-current={current === key ? 'page' : undefined}
      className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        current === key ? 'bg-primary text-background' : 'text-primary hover:bg-secondary'
      }`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {label}
    </Link>
  );
  return (
    <nav aria-label={t('agency.fleetView')} className="flex gap-1 rounded-xl border border-primary/15 p-1">
      {item('/agency/fleet', 'list', List, t('agency.viewList'))}
      {item('/agency/fleet/map', 'map', MapIcon, t('agency.viewMap'))}
    </nav>
  );
}

/** The agency's trucks: who drives each one and whether it can take loads. */
export default function AvailableTrucks() {
  const { t } = useTranslation('common');
  const [params, setParams] = useSearchParams();
  const { loading, failed, reload, trucks, drivers, activeTripByTruck, replaceTruck, setList } = useAgencyFleet();
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [papersTarget, setPapersTarget] = useState(null);
  const closePapers = useCallback(() => setPapersTarget(null), []);

  // Home's "Add truck" opens the form straight away.
  useEffect(() => {
    if (params.get('add') === '1') {
      setAdding(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const run = async (truckId, fn, failKey) => {
    setBusyId(truckId);
    try {
      await fn();
    } catch (err) {
      flash.error(err?.response?.data?.message || t(failKey));
    } finally {
      setBusyId(null);
    }
  };

  const assignDriver = (truck, driverId) =>
    run(
      truck._id,
      async () => {
        const { data } = await assignAgencyTruckDriver(truck._id, driverId || null);
        replaceTruck(data.truck, { clearDriverElsewhere: driverId || undefined });
      },
      'agency.driverChangeFailed'
    );

  const togglePaused = (truck) =>
    run(
      truck._id,
      async () => {
        const { data } = await updateAgencyTruck(truck._id, { isActive: !truck.isActive });
        replaceTruck(data.truck);
      },
      'agency.truckUpdateFailed'
    );

  const remove = () => {
    const truck = removeTarget;
    return run(
      truck._id,
      async () => {
        await deleteAgencyTruck(truck._id);
        setList('trucks', (list) => list.filter((x) => x._id !== truck._id));
        setRemoveTarget(null);
        flash.success(t('agency.truckRemoved', { reg: truck.registrationNumber }));
      },
      'agency.truckRemoveFailed'
    );
  };

  const add = async (payload) => {
    const { data } = await addAgencyTruck(payload);
    setList('trucks', (list) => [data.truck, ...list]);
  };

  // Errors are shown inside the sheet; success sends the truck for checks.
  const savePapers = async (payload) => {
    const { data } = await updateAgencyTruck(papersTarget._id, payload);
    replaceTruck(data.truck);
    flash.success(t('agency.papersSent', { reg: data.truck.registrationNumber }));
  };

  if (loading) return <SkeletonList count={3} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl">
      {trucks.length === 0 ? (
        <EmptyState icon={Truck} title={t('agency.noTrucksTitle')} body={t('agency.noTrucksBody')} />
      ) : (
        <>
          <FleetViewSwitch current="list" />
          <ul className="mt-4 space-y-3">
            {trucks.map((truck) => (
              <li key={truck._id}>
                <TruckCard
                  truck={truck}
                  drivers={drivers}
                  trip={activeTripByTruck.get(String(truck._id))}
                  busy={busyId === truck._id}
                  onAssignDriver={(driverId) => assignDriver(truck, driverId)}
                  onTogglePaused={() => togglePaused(truck)}
                  onRemove={() => setRemoveTarget(truck)}
                  onUpdatePapers={() => setPapersTarget(truck)}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      <StickyActionBar keepTabs primary={{ label: t('agency.addTruck'), onClick: () => setAdding(true) }} />

      <BottomSheet
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={t('agency.removeTitle', { reg: removeTarget?.registrationNumber || '' })}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary"
            >
              {t('agency.keepTruck')}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={busyId === removeTarget?._id}
              className="min-h-[48px] rounded-xl border-2 border-danger px-5 text-base font-semibold text-danger transition hover:bg-secondary disabled:opacity-50"
            >
              {t('agency.removeConfirm')}
            </button>
          </div>
        }
      >
        <p className="text-base text-primary">{t('agency.removeBody')}</p>
      </BottomSheet>

      <AddTruckSheet open={adding} onSubmit={add} onClose={() => setAdding(false)} />
      <TruckPapersSheet key={papersTarget?._id || 'none'} truck={papersTarget} onSubmit={savePapers} onClose={closePapers} />
    </div>
  );
}
