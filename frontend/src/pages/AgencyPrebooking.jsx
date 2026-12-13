import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import api from '../services/api';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';

const fmt = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const Badge = ({ children, variant = 'default' }) => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const cls = {
    default: 'bg-secondary/40 text-primary/70',
    warning: 'bg-warning/15 text-warning',
    success: 'bg-success/15 text-success',
    info: 'bg-primary/10 text-primary',
  }[variant];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono-ls text-[10px] font-bold tracking-wide ${cls}`}>
      {children}
    </span>
  );
};

/**
 * AgencyPrebooking
 *
 * Agency-specific pre-booking view. Shows the agency:
 * 1. All their fleet vehicles that are currently in transit (on a delivery)
 *    — these are the candidates for pre-booking by admin.
 * 2. For each in-transit truck, which new shipments near its drop point
 *    the system has detected as pre-bookable.
 * 3. A clear call to action to enable "Empty Return" for vehicles finishing soon.
 *
 * Agencies see this per-truck, since they manage multiple vehicles.
 */
const AgencyPrebooking = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [shipments, setShipments] = useState(null);   // active shipments for fleet
  const [vehicles, setVehicles] = useState(null);      // fleet vehicles
  const [checks, setChecks] = useState({});            // { vehicleId: { loading, matches } }
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const [shipmentsRes, vehiclesRes] = await Promise.all([
        api.get('/shipments/agency-fleet'),
        api.get('/agency/fleet-vehicles'),
      ]);

      const allShipments = shipmentsRes.data.shipments || [];
      const allVehicles = vehiclesRes.data.vehicles || [];

      setShipments(allShipments);
      setVehicles(allVehicles);

      // For each vehicle currently in transit, check what loads are nearby its drop
      const inTransitShipments = allShipments.filter((s) =>
        ['accepted', 'picked_up', 'in_transit'].includes(s.status) &&
        s.drop?.location?.coordinates?.length === 2
      );

      inTransitShipments.forEach((s) => {
        const vId = s.assignedVehicle?._id || s.assignedVehicle;
        if (!vId) return;

        setChecks((prev) => ({ ...prev, [vId]: { loading: true, matches: [] } }));
        const [lng, lat] = s.drop.location.coordinates;
        const params = new URLSearchParams({ lng, lat });
        api
          .get(`/shipments/prebooking-check?${params}`)
          .then(({ data: d }) =>
            setChecks((prev) => ({
              ...prev,
              [vId]: { loading: false, matches: d.nearbyActiveTrips || [] },
            }))
          )
          .catch(() =>
            setChecks((prev) => ({ ...prev, [vId]: { loading: false, matches: [] } }))
          );
      });
    } catch {
      setError('Could not load fleet data. Please try again.');
    } finally {
      if (silent) setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const inTransitShipments = shipments?.filter((s) =>
    ['accepted', 'picked_up', 'in_transit'].includes(s.status)
  ) || [];

  const prebookableCount = inTransitShipments.filter(
    (s) => {
      const vId = s.assignedVehicle?._id || s.assignedVehicle;
      return (checks[vId]?.matches?.length || 0) > 0;
    }
  ).length;

  const idleVehicles = vehicles?.filter((v) =>
    !inTransitShipments.some((s) => {
      const assignedId = s.assignedVehicle?._id?.toString() || s.assignedVehicle?.toString();
      return assignedId === v._id?.toString();
    })
  ) || [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-primary">AI Pre-Booking — Fleet View</h2>
          <p className="mt-0.5 text-sm text-[#5B7A70]">{t('dashboard:auto.seewhichofyourt', "See which of your trucks can be pre-booked for a new load before they finish their current delivery.")}</p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="rounded-lg border border-primary/15 px-3 py-1.5 font-mono-ls text-[11px] text-[#5B7A70] transition hover:border-primary/40 disabled:opacity-50"
        >
          {refreshing ? '↻ Refreshing…' : '↻ REFRESH'}
        </button>
      </div>

      {/* Stats */}
      {shipments !== null && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-primary/10 bg-secondary/10 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-[#5B7A70]">{t('dashboard:auto.trucksintransit', "TRUCKS IN TRANSIT")}</p>
            <p className="mt-1 text-2xl font-bold text-primary">{inTransitShipments.length}</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.currentlydelive', "Currently delivering loads")}</p>
          </div>
          <div className="rounded-xl border border-warning/20 bg-warning/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-warning">{t('dashboard:auto.prebookable', "PRE-BOOKABLE")}</p>
            <p className="mt-1 text-2xl font-bold text-warning">{prebookableCount}</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.truckswithnewlo', "Trucks with new loads near their drop point")}</p>
          </div>
          <div className="rounded-xl border border-success/20 bg-success/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-success">{t('dashboard:auto.idletrucks', "IDLE TRUCKS")}</p>
            <p className="mt-1 text-2xl font-bold text-success">{idleVehicles.length}</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.availableforimm', "Available for immediate assignment")}</p>
          </div>
        </div>
      )}

      {/* Info Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-primary/10 bg-secondary/10 px-5 py-4">
        <span className="mt-0.5 text-lg">💡</span>
        <div>
          <p className="text-sm font-semibold text-primary">{t('dashboard:auto.howfleetprebook', "How Fleet Pre-Booking Works")}</p>
          <p className="mt-0.5 text-xs text-[#5B7A70]">
            When one of your trucks is finishing a delivery near a shipper's pickup point, our AI flags it for
            pre-booking. The admin can then assign that truck to the new load{' '}
            <span className="font-semibold text-warning">before it finishes the current trip</span> — eliminating
            dead miles, maximising revenue per vehicle, and giving shippers faster pickups.
          </p>
        </div>
      </div>

      {/* In-Transit Trucks */}
      <section>
        <h3 className="mb-3 font-display text-base font-semibold text-primary">
          🚛 Trucks In Transit
          {inTransitShipments.length > 0 && (
            <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 font-mono-ls text-[11px] text-primary">
              {inTransitShipments.length}
            </span>
          )}
        </h3>

        {shipments === null && !error ? (
          <TruckLoader fullScreen={false} />
        ) : error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : inTransitShipments.length === 0 ? (
          <EmptyState
            title={t('dashboard:auto.notrucksintrans', "No trucks in transit")}
            body={t('dashboard:auto.prebookingoppor', "Pre-booking opportunities appear here when your fleet vehicles are actively delivering loads. Assign your trucks to shipments to unlock AI pre-booking.")}
          />
        ) : (
          <div className="space-y-4">
            {inTransitShipments.map((s) => {
              const vId = s.assignedVehicle?._id || s.assignedVehicle;
              const check = checks[vId] || { loading: false, matches: [] };
              const hasMatches = check.matches?.length > 0;
              const vehicle = s.assignedVehicle;
              const driver = vehicle?.driver || s.assignedDriver;

              return (
                <div
                  key={s._id}
                  className={`rounded-xl border p-5 transition ${
                    hasMatches
                      ? 'border-warning/30 bg-warning/5'
                      : 'border-primary/10 bg-secondary/10'
                  }`}
                >
                  {/* Truck & Route Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono-ls text-sm font-bold text-primary">
                          {vehicle?.registrationNumber || 'TRUCK'}
                        </p>
                        <Badge variant="info">{s.status.replace(/_/g, ' ').toUpperCase()}</Badge>
                        {hasMatches && <Badge variant="warning">{t('dashboard:auto.prebookopportun', "PRE-BOOK OPPORTUNITY")}</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-[#5B7A70]">
                        {s.pickup?.city} → <span className="font-semibold text-primary">{s.drop?.city}</span>
                        {' · '}{s.goodsType} · {s.weight}kg
                      </p>
                      {driver && (
                        <p className="mt-0.5 text-[11px] text-[#5B7A70]">
                          Driver: {driver?.name || 'Assigned'}
                          {driver?.phone ? ` · ${driver.phone}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-[#5B7A70]">{t('dashboard:auto.droppingat', "Dropping at")}</p>
                      <p className="text-sm font-bold text-primary">{s.drop?.city}</p>
                    </div>
                  </div>

                  {/* Pre-Booking Candidates near drop city */}
                  <div className="mt-4">
                    {check.loading ? (
                      <div className="flex items-center gap-2">
                        <span className="animate-pulse"></span>
                        <p className="text-xs text-[#5B7A70]">Scanning for loads near {s.drop?.city}…</p>
                      </div>
                    ) : hasMatches ? (
                      <div>
                        <p className="mb-2 font-mono-ls text-[10px] tracking-wider text-warning">
                          {check.matches.length} LOAD{check.matches.length > 1 ? 'S' : ''} AVAILABLE NEAR {s.drop?.city?.toUpperCase()} FOR PRE-BOOKING
                        </p>
                        <div className="space-y-2">
                          {check.matches.map((m, idx) => (
                            <div
                              key={idx}
                              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-warning/15 bg-background px-4 py-3"
                            >
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant="warning">{t('dashboard:auto.pendingshipment', "PENDING SHIPMENT")}</Badge>
                                  {m.vehicleType && (
                                    <Badge variant="success">{m.vehicleType.replace(/_/g, ' ')}</Badge>
                                  )}
                                  {idx === 0 && <Badge variant="info">🤖 BEST MATCH</Badge>}
                                </div>
                                <p className="mt-1 text-xs text-[#5B7A70]">{t('dashboard:auto.pickupnear', "Pickup near")}<span className="font-semibold">{m.dropCity || s.drop?.city}</span>
                                  {m.distanceFromDropToPickupKm != null && ` · ${m.distanceFromDropToPickupKm} km from your drop point`}
                                  {m.etaMinutes != null && ` · ETA ~${m.etaMinutes} min`}
                                </p>
                              </div>
                              <div className="shrink-0 rounded-lg bg-warning/10 px-3 py-1.5 text-center">
                                <p className="font-mono-ls text-[10px] text-warning">{t('dashboard:auto.admin', "ADMIN")}</p>
                                <p className="text-[10px] font-bold text-warning">{t('dashboard:auto.confirms', "CONFIRMS")}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                        <p className="mt-3 text-[11px] text-[#5B7A70]">
                          💡 The admin will review and confirm the best pre-booking match for this truck.
                          Pre-bookings eliminate dead return miles and maximise fleet revenue.
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[#5B7A70]">
                        No pending shipments found near {s.drop?.city} right now. The AI is monitoring continuously.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Idle Vehicles (can take on new loads immediately) */}
      {idleVehicles.length > 0 && (
        <section>
          <h3 className="mb-3 font-display text-base font-semibold text-primary">
            ⚡ Idle & Available Now
          </h3>
          <div className="space-y-2">
            {idleVehicles.map((v) => (
              <div
                key={v._id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-success/15 bg-success/5 px-5 py-3"
              >
                <div>
                  <p className="font-mono-ls text-sm font-bold text-primary">
                    {v.registrationNumber}
                  </p>
                  <p className="text-xs text-[#5B7A70]">
                    {v.type?.replace(/_/g, ' ')} · {v.capacityWeight}T
                    {v.locationLabel ? ` · ${v.locationLabel}` : ''}
                  </p>
                </div>
                <Badge variant="success">{t('dashboard:auto.available', "AVAILABLE")}</Badge>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default AgencyPrebooking;
