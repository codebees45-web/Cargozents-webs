import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import api from '../services/api';

const fmt = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const Badge = ({ children, variant = 'default' }) => {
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
 * ShipperPrebooking
 * Shows all the shipper's requested/pending shipments and, for each,
 * whether any pre-booking candidates exist nearby. The shipper can see
 * this info to understand how quickly admin can match a truck.
 */
const ShipperPrebooking = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
    const [shipments, setShipments] = useState(null);
  const [checks, setChecks] = useState({});
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = async (silent = false) => {
    if (silent) setRefreshing(true);
    try {
      const { data } = await api.get('/shipments/mine');
      const all = data.shipments || [];
      setShipments(all);

      // Check prebooking for every pending/requested shipment
      const pending = all.filter((s) =>
        ['requested', 'assigned'].includes(s.status) &&
        s.pickup?.location?.coordinates?.length === 2
      );

      pending.forEach((s) => {
        setChecks((prev) => ({ ...prev, [s._id]: { loading: true, matches: [] } }));
        const [lng, lat] = s.pickup.location.coordinates;
        const params = new URLSearchParams({ lng, lat, vehicleType: s.vehicleRequired, weight: s.weight });
        api
          .get(`/shipments/prebooking-check?${params}`)
          .then(({ data: d }) =>
            setChecks((prev) => ({
              ...prev,
              [s._id]: { loading: false, matches: d.nearbyActiveTrips || [] },
            }))
          )
          .catch(() =>
            setChecks((prev) => ({ ...prev, [s._id]: { loading: false, matches: [] } }))
          );
      });
    } catch {
      setError('Could not load your shipments. Please try again.');
    } finally {
      if (silent) setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const pendingShipments = shipments?.filter((s) =>
    ['requested', 'assigned'].includes(s.status)
  ) || [];

  const prebookableCount = pendingShipments.filter(
    (s) => (checks[s._id]?.matches?.length || 0) > 0
  ).length;

  return (
    <DashboardLayout
      title={t('dashboard:auto.aiprebooking', "AI Pre-Booking")}
      subtitle={t('dashboard:auto.monitorwhichofy', "Monitor which of your pending shipments have trucks finishing deliveries nearby — faster matching means faster pickups.")}
    >
      {/* Stats Row */}
      {shipments !== null && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-primary/10 bg-secondary/10 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-[#5B7A70]">{t('dashboard:auto.pendingshipment', "PENDING SHIPMENTS")}</p>
            <p className="mt-1 text-2xl font-bold text-primary">{pendingShipments.length}</p>
          </div>
          <div className="rounded-xl border border-warning/20 bg-warning/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-warning">{t('dashboard:auto.prebookablenow', "PRE-BOOKABLE NOW")}</p>
            <p className="mt-1 text-2xl font-bold text-warning">{prebookableCount}</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.trucksfinishing', "Trucks finishing near your pickups")}</p>
          </div>
          <div className="rounded-xl border border-success/20 bg-success/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-success">{t('dashboard:auto.expectedbenefit', "EXPECTED BENEFIT")}</p>
            <p className="mt-1 text-2xl font-bold text-success">30–50%</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.fasterpickupwit', "Faster pickup with pre-book match")}</p>
          </div>
        </div>
      )}

      {/* Refresh Button */}
      <div className="mb-5 flex justify-end">
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="rounded-lg border border-primary/15 px-3 py-1.5 font-mono-ls text-[11px] text-[#5B7A70] transition hover:border-primary/40 disabled:opacity-50"
        >
          {refreshing ? '↻ Refreshing…' : '↻ REFRESH'}
        </button>
      </div>

      {/* Content */}
      {shipments === null && !error ? (
        <TruckLoader fullScreen={false} />
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : pendingShipments.length === 0 ? (
        <EmptyState
          title={t('dashboard:auto.nopendingshipme', "No pending shipments")}
          body={t('dashboard:auto.prebookingoppor', "Pre-booking opportunities show here when you have shipments awaiting assignment. Post a new shipment to get started.")}
          actionLabel="Post a Shipment"
          onAction={() => (window.location.href = '/shipper/post-shipment')}
        />
      ) : (
        <div className="space-y-4">
          {pendingShipments.map((s) => {
            const check = checks[s._id] || { loading: false, matches: [] };
            const hasMatches = check.matches?.length > 0;

            return (
              <div
                key={s._id}
                className={`rounded-xl border p-5 transition ${
                  hasMatches
                    ? 'border-warning/30 bg-warning/5'
                    : 'border-primary/10 bg-secondary/10'
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {s.pickup?.city} → {s.drop?.city}
                      </p>
                      <Badge variant={s.status === 'assigned' ? 'info' : 'default'}>
                        {s.status.toUpperCase()}
                      </Badge>
                      {hasMatches && <Badge variant="warning">{t('dashboard:auto.prebookavailabl', "PRE-BOOK AVAILABLE")}</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-[#5B7A70]">
                      {s.goodsType} · {s.weight}kg · {s.vehicleRequired?.replace(/_/g, ' ')}
                      {' · '}Scheduled: {fmt(s.scheduledDate)}
                      {' · '}₹{s.estimatedPrice?.toLocaleString('en-IN') || '—'}
                    </p>
                  </div>
                </div>

                {/* Pre-booking result */}
                <div className="mt-4">
                  {check.loading ? (
                    <div className="flex items-center gap-2">
                      <span className="animate-pulse"></span>
                      <p className="text-xs text-[#5B7A70]">Scanning for nearby trucks…</p>
                    </div>
                  ) : hasMatches ? (
                    <div>
                      <p className="mb-2 font-mono-ls text-[10px] tracking-wider text-warning">
                        {check.matches.length} PRE-BOOKING CANDIDATE{check.matches.length > 1 ? 'S' : ''} — TRUCKS FINISHING NEAR {s.pickup?.city?.toUpperCase()}
                      </p>
                      <div className="space-y-2">
                        {check.matches.map((m, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-warning/20 bg-background px-4 py-3"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="warning">{t('dashboard:auto.intransit', "IN TRANSIT")}</Badge>
                              <Badge variant="success">{m.vehicleType?.replace(/_/g, ' ')}</Badge>
                              {idx === 0 && <Badge variant="info">🤖 BEST MATCH</Badge>}
                            </div>
                            <p className="mt-1 text-xs text-[#5B7A70]">
                              Finishing in{' '}
                              <span className="font-semibold text-primary">{m.dropCity}</span>
                              {' · '}{m.distanceFromDropToPickupKm} km from your pickup
                              {' · '}ETA ~{m.etaMinutes} min
                            </p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 text-[11px] text-[#5B7A70]">
                        💡 The admin will review and confirm the best match. Pre-booked trucks arrive{' '}
                        <span className="font-semibold text-success">30–50% faster</span> and may qualify for a backhaul discount.
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5B7A70]">
                      No trucks finishing near {s.pickup?.city} right now. The system is monitoring in real-time.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
};

export default ShipperPrebooking;
