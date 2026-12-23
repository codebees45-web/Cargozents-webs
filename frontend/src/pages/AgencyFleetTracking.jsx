import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Crosshair, MapPinOff, Navigation } from 'lucide-react';
import MapView from '../components/common/MapView';
import EmptyState from '../components/common/EmptyState';
import BottomSheet from '../components/ui/BottomSheet';
import PersonCard from '../components/ui/PersonCard';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { FleetViewSwitch } from './AvailableTrucks';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import useAgencyFleet, { latLngOf, truckBlocker } from '../hooks/useAgencyFleet';
import { useFleetTracking } from '../hooks/useLiveTracking';
import { setVehicleLocation } from '../services/agencyService';
import { formatLocationFreshness } from '../utils/locationFreshness';
import { flash } from '../utils/flash';

const INDIA_CENTER = [20.5937, 78.9629];

/**
 * One map for the whole fleet (this replaces the separate "Truck tracking"
 * and "Fleet locations" screens). Tap a truck to see its driver, current
 * trip and last position; trucks without live GPS can be placed by hand.
 */
export default function AgencyFleetTracking() {
  const { t } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [params, setParams] = useSearchParams();
  const { loading, failed, reload, trucks: baseTrucks, activeTripByTruck, replaceTruck } = useAgencyFleet({ pollMs: 30000 });
  const [live, setLive] = useState({}); // vehicleId -> latest socket push
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState(null); // [lat, lng]
  const [saving, setSaving] = useState(false);

  // Live GPS from this agency's own trucks only (the server scopes the room).
  useFleetTracking(true, (payload) => {
    if (!payload?.vehicleId) return;
    setLive((prev) => ({ ...prev, [payload.vehicleId]: payload }));
  });

  const trucks = useMemo(
    () =>
      baseTrucks.map((tr) => {
        const push = live[tr._id];
        if (!push) return tr;
        if (push.stopped) return { ...tr, isSharingLocation: false };
        // Ignore a push older than what the last poll already gave us.
        if (tr.locationUpdatedAt && new Date(push.locationUpdatedAt) < new Date(tr.locationUpdatedAt)) return tr;
        return {
          ...tr,
          currentLocation: { type: 'Point', coordinates: push.coordinates },
          locationUpdatedAt: push.locationUpdatedAt,
          isSharingLocation: true,
          locationSource: 'gps',
        };
      }),
    [baseTrucks, live]
  );

  const selectedId = params.get('truck');
  const selected = trucks.find((tr) => tr._id === selectedId) || null;
  const trip = selected ? activeTripByTruck.get(String(selected._id)) : null;
  const select = useCallback((id) => setParams(id ? { truck: id } : {}, { replace: true }), [setParams]);

  const markers = useMemo(() => {
    const list = trucks
      .map((tr) => {
        const at = latLngOf(tr.currentLocation);
        return at ? { id: tr._id, lat: at[0], lng: at[1], label: tr.registrationNumber, isVehicle: true, selected: tr._id === selectedId } : null;
      })
      .filter(Boolean);
    if (trip) {
      const p = latLngOf(trip.pickup?.location);
      const d = latLngOf(trip.drop?.location);
      if (p) list.push({ id: `pickup-${trip._id}`, lat: p[0], lng: p[1], type: 'pickup', label: t('agency.pickupIn', { city: trip.pickup?.city || '' }) });
      if (d) list.push({ id: `drop-${trip._id}`, lat: d[0], lng: d[1], type: 'drop', label: t('agency.dropIn', { city: trip.drop?.city || '' }) });
    }
    return list;
  }, [trucks, selectedId, trip, t]);

  const route = useMemo(() => {
    if (!trip) return null;
    const p = latLngOf(trip.pickup?.location);
    const d = latLngOf(trip.drop?.location);
    return p && d ? [p, d] : null;
  }, [trip]);

  const located = markers.filter((m) => m.isVehicle).length;
  const sorted = useMemo(
    () => [...trucks].sort((a, b) => Number(activeTripByTruck.has(String(b._id))) - Number(activeTripByTruck.has(String(a._id)))),
    [trucks, activeTripByTruck]
  );

  const openPicker = () => {
    setPicked(latLngOf(selected?.currentLocation));
    setPicking(true);
  };

  const savePosition = async () => {
    if (!selected || !picked) return;
    setSaving(true);
    try {
      const { data } = await setVehicleLocation(selected._id, [picked[1], picked[0]]);
      replaceTruck({ ...selected, ...data.vehicle, driver: data.vehicle.driver || selected.driver });
      setLive((prev) => {
        const next = { ...prev };
        delete next[selected._id];
        return next;
      });
      setPicking(false);
      flash.success(t('agency.positionSaved', { reg: selected.registrationNumber }));
    } catch (err) {
      flash.error(err?.response?.data?.message || t('agency.positionFailed'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <SkeletonList count={3} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mx-auto max-w-2xl lg:max-w-none">
        <FleetViewSwitch current="map" />
      </div>

      {trucks.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon={MapPinOff} title={t('agency.noTrucksTitle')} body={t('agency.noTrucksBody')} />
        </div>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <div className="overflow-hidden rounded-2xl border border-primary/10">
              <MapView
                markers={markers}
                route={route}
                center={null}
                fitMarkers
                height="min(55dvh, 460px)"
                onMarkerClick={(id) => trucks.some((tr) => tr._id === id) && select(id)}
              />
            </div>
            <p className="mt-2 text-sm text-muted">{t('agency.locatedCount', { located, total: trucks.length })}</p>
          </div>

          <div className="space-y-4">
            {selected && (
              <section aria-labelledby="sel-truck" className="space-y-3 rounded-2xl border-2 border-accent bg-background p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 id="sel-truck" className="font-display text-lg font-bold text-primary">
                      {selected.registrationNumber}
                    </h2>
                    <p className="text-sm text-muted">{typeLabel(selected.type)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => select(null)}
                    className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-primary underline"
                  >
                    {t('ui.close')}
                  </button>
                </div>

                <p className="text-sm text-primary">
                  {latLngOf(selected.currentLocation) ? formatLocationFreshness(selected).text : t('agency.noPosition')}
                </p>

                {trip ? (
                  <div className="rounded-xl bg-secondary p-3">
                    <p className="font-semibold text-primary">
                      {trip.pickup?.city || '—'} → {trip.drop?.city || '—'}
                    </p>
                    <p className="text-sm text-muted">{[trip.goodsType, trip.weight ? t('ui.kg', { kg: trip.weight }) : ''].filter(Boolean).join(' · ')}</p>
                    <StatusBadge status={trip.status} className="mt-2" />
                  </div>
                ) : (
                  <p className="text-sm text-muted">{truckBlocker(selected) ? t(`agency.blocker_${truckBlocker(selected)}`) : t('agency.noTripNow')}</p>
                )}

                {selected.driver ? (
                  <PersonCard name={selected.driver.name} subtitle={t('agency.driver')} phone={selected.driver.phone} />
                ) : (
                  <p className="text-sm text-muted">{t('agency.blocker_noDriver')}</p>
                )}

                {selected.isSharingLocation ? (
                  <p className="flex items-center gap-2 text-sm text-primary">
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                    {t('agency.sharingLive')}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={openPicker}
                    className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border-2 border-primary px-4 text-base font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Crosshair className="h-5 w-5" aria-hidden="true" />
                    {t('agency.setByHand')}
                  </button>
                )}
              </section>
            )}

            <section aria-labelledby="truck-list">
              <h2 id="truck-list" className="sr-only">
                {t('agency.fleetTitle')}
              </h2>
              <ul className="space-y-2">
                {sorted.map((tr) => {
                  const tTrip = activeTripByTruck.get(String(tr._id));
                  const hasPos = Boolean(latLngOf(tr.currentLocation));
                  return (
                    <li key={tr._id}>
                      <button
                        type="button"
                        aria-pressed={tr._id === selectedId}
                        onClick={() => select(tr._id)}
                        className={`flex min-h-[64px] w-full items-center gap-3 rounded-2xl border bg-background p-3 text-left transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                          tr._id === selectedId ? 'border-primary' : 'border-primary/10'
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-primary">{tr.registrationNumber}</span>
                          <span className="block truncate text-sm text-muted">
                            {tTrip
                              ? t('agency.onTripTo', { from: tTrip.pickup?.city || '—', to: tTrip.drop?.city || '—' })
                              : hasPos
                              ? formatLocationFreshness(tr).text
                              : t('agency.noPosition')}
                          </span>
                        </span>
                        {tr.isSharingLocation && <Navigation className="h-4 w-4 shrink-0 text-primary" aria-label={t('agency.sharingLive')} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      )}

      <BottomSheet
        open={picking && Boolean(selected)}
        onClose={() => setPicking(false)}
        title={t('agency.setByHandTitle', { reg: selected?.registrationNumber || '' })}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPicking(false)}
              className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary"
            >
              {t('agency.cancel')}
            </button>
            <button
              type="button"
              onClick={savePosition}
              disabled={!picked || saving}
              className="min-h-[48px] rounded-xl bg-accent px-5 text-base font-bold text-navy transition hover:brightness-95 disabled:opacity-50"
            >
              {saving ? t('ui.loading') : t('agency.savePosition')}
            </button>
          </div>
        }
      >
        <p className="mb-3 text-sm text-muted">{t('agency.setByHandHelp')}</p>
        <MapView
          markers={picked ? [{ id: 'picked', lat: picked[0], lng: picked[1], isVehicle: true, label: selected?.registrationNumber }] : []}
          center={picked || INDIA_CENTER}
          zoom={picked ? 13 : 5}
          height="min(50dvh, 380px)"
          onMapClick={(lat, lng) => setPicked([lat, lng])}
        />
      </BottomSheet>
    </div>
  );
}
