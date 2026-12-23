import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import api from '../services/api';

const AdminPrebookings = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [suggestions, setSuggestions] = useState(null);
  const [error, setError] = useState('');
  const [assigningKey, setAssigningKey] = useState(null);
  const [filter, setFilter] = useState('prebookable'); // 'prebookable' | 'all'

  const load = () => {
    setSuggestions(null);
    setError('');
    api
      .get('/shipments/prebooking-suggestions')
      .then(({ data }) => setSuggestions(data.suggestions || []))
      .catch((err) => {
        setSuggestions([]);
        setError(err?.response?.data?.message || 'Could not load pre-booking suggestions.');
      });
  };

  useEffect(load, []);

  // prebook: the truck is finishing another trip; the server only allows
  // that when asked explicitly.
  const assign = async (shipmentId, vehicleId, prebook = false) => {
    const key = `${shipmentId}-${vehicleId}`;
    setAssigningKey(key);
    setError('');
    try {
      await api.patch(`/shipments/${shipmentId}/assign`, { vehicleId, ...(prebook ? { prebook: true } : {}) });
      load(); // Reload after assignment
    } catch (err) {
      setError(err.response?.data?.message || 'Assignment failed.');
      setAssigningKey(null);
    }
  };

  const filtered =
    suggestions?.filter((s) =>
      filter === 'prebookable' ? s.hasPrebookOption : true
    ) || [];

  const prebookableCount = suggestions?.filter((s) => s.hasPrebookOption).length || 0;

  return (
    <DashboardLayout
      title={t('dashboard:auto.aiprebooking', "AI Pre-Booking")}
      subtitle={t('dashboard:auto.trucksfinishing', "Trucks finishing their current trip near a new shipment's pickup — pre-assign them before they go idle.")}
    >
      {/* Stats Bar */}
      {suggestions && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-primary/10 bg-secondary/10 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-[#5B7A70]">{t('dashboard:auto.pendingshipment', "PENDING SHIPMENTS")}</p>
            <p className="mt-1 text-2xl font-bold text-primary">{suggestions.length}</p>
          </div>
          <div className="rounded-xl border border-warning/20 bg-warning/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-warning">{t('dashboard:auto.prebookable', "PRE-BOOKABLE")}</p>
            <p className="mt-1 text-2xl font-bold text-warning">{prebookableCount}</p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.shipmentswithac', "Shipments with active trucks finishing nearby")}</p>
          </div>
          <div className="rounded-xl border border-success/20 bg-success/5 p-4">
            <p className="font-mono-ls text-[10px] tracking-wider text-success">{t('dashboard:auto.matchrate', "MATCH RATE")}</p>
            <p className="mt-1 text-2xl font-bold text-success">
              {suggestions.length > 0 ? Math.round((prebookableCount / suggestions.length) * 100) : 0}%
            </p>
            <p className="mt-0.5 text-[11px] text-[#5B7A70]">{t('dashboard:auto.ofpendingshipme', "Of pending shipments have pre-book candidates")}</p>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="mb-5 flex gap-2">
        {[
          { value: 'prebookable', label: `Pre-bookable (${prebookableCount})` },
          { value: 'all', label: `All pending (${suggestions?.length || 0})` },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full border px-4 py-1.5 font-mono-ls text-[11px] tracking-wide transition ${
              filter === f.value
                ? 'border-primary bg-primary text-white'
                : 'border-primary/15 text-[#5B7A70] hover:border-primary/40'
            }`}
          >
            {f.label.toUpperCase()}
          </button>
        ))}
        <button
          onClick={load}
          className="ml-auto rounded-lg border border-primary/15 px-3 py-1.5 font-mono-ls text-[11px] text-[#5B7A70] transition hover:border-primary/40"
        >
          ↻ REFRESH
        </button>
      </div>

      {/* Content */}
      <div>
        {suggestions === null ? (
          <TruckLoader fullScreen={false} />
        ) : error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={filter === 'prebookable' ? 'No pre-booking opportunities right now' : 'No pending shipments'}
            body={
              filter === 'prebookable'
                ? 'Pre-booking matches appear when a truck is actively delivering a load to a city where a new shipment needs pickup. Post more shipments or wait for active trucks to approach their destinations.'
                : 'No shipments are awaiting assignment right now.'
            }
          />
        ) : (
          <div className="space-y-4">
            {filtered.map((s) => (
              <div
                key={s.shipment._id}
                className={`rounded-xl border p-5 transition ${
                  s.hasPrebookOption
                    ? 'border-warning/30 bg-warning/5'
                    : 'border-primary/10 bg-secondary/10'
                }`}
              >
                {/* Shipment Header */}
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {s.shipment.pickupCity} → {s.shipment.dropCity}
                      </p>
                      {s.hasPrebookOption && (
                        <span className="rounded-full bg-warning/15 px-2.5 py-0.5 font-mono-ls text-[10px] font-bold text-warning">{t('dashboard:auto.prebookavailabl', "PRE-BOOK AVAILABLE")}</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5B7A70]">
                      {s.shipment.goodsType} · {s.shipment.weight}kg · {s.shipment.vehicleRequired?.replace('_', ' ')}
                      {' · '}Shipper: {s.shipment.shipper?.name}
                      {' · '}₹{s.shipment.estimatedPrice?.toLocaleString('en-IN')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5B7A70]">
                      Scheduled: {new Date(s.shipment.scheduledDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      {' · '}{s.totalMatches} total match{s.totalMatches !== 1 ? 'es' : ''} found
                    </p>
                  </div>
                </div>

                {/* Pre-Book Matches */}
                {s.prebookMatches.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 font-mono-ls text-[10px] tracking-wider text-warning">
                      PRE-BOOKING CANDIDATES — trucks currently in transit, finishing near {s.shipment.pickupCity}
                    </p>
                    <div className="space-y-2">
                      {s.prebookMatches.map((m, idx) => (
                        <div
                          key={m.vehicleId}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-warning/20 bg-background px-4 py-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-ls text-xs font-medium text-primary">{m.registrationNumber}</span>
                              <span className="rounded-full bg-warning/10 px-2 py-0.5 font-mono-ls text-[10px] text-warning">{t('dashboard:auto.prebooking', "PRE-BOOKING")}</span>
                              {idx === 0 && (
                                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                                  🤖 AI TOP PICK
                                </span>
                              )}
                              <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                                Score {m.priorityScore}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#5B7A70]">
                              {m.driver.name} · {m.driver.phone}
                              {' · '}Finishing load in <span className="font-semibold text-warning">{m.currentShipmentDropCity}</span>
                              {' · '}{m.distanceToPickupKm} km to new pickup · ETA {m.etaMinutes} min
                              {m.driver.rating ? ` · ★ ${m.driver.rating}` : ''}
                            </p>
                            <p className="mt-1 font-mono-ls text-[10px] text-[#5B7A70]">
                              proximity {m.scoreBreakdown.proximity} · backhaul {m.scoreBreakdown.backhaul} · route overlap{' '}
                              {m.scoreBreakdown.routeOverlap} · rating {m.scoreBreakdown.rating} · capacity fit {m.scoreBreakdown.capacityFit}
                            </p>
                          </div>
                          <button
                            disabled={assigningKey === `${s.shipment._id}-${m.vehicleId}`}
                            onClick={() => assign(s.shipment._id, m.vehicleId, true)}
                            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 shrink-0 rounded-lg bg-warning px-4 py-2 text-xs font-bold text-[#0A261D] shadow-sm transition hover:shadow-md disabled:opacity-50"
                          >
                            {assigningKey === `${s.shipment._id}-${m.vehicleId}` ? 'Assigning…' : 'Pre-Book Now'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Idle / Available Matches */}
                {s.idleMatches.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 font-mono-ls text-[10px] tracking-wider text-[#5B7A70]">
                      AVAILABLE NOW — idle trucks near {s.shipment.pickupCity}
                    </p>
                    <div className="space-y-2">
                      {s.idleMatches.map((m) => (
                        <div
                          key={m.vehicleId}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-lg border border-primary/10 bg-background px-4 py-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-ls text-xs text-primary">{m.registrationNumber}</span>
                              {m.isBackhaulMatch && (
                                <span className="rounded-full bg-success/10 px-2 py-0.5 font-mono-ls text-[10px] text-success">{t('dashboard:auto.backhaul', "BACKHAUL")}</span>
                              )}
                              <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-semibold text-success">
                                Score {m.priorityScore}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#5B7A70]">
                              {m.driver.name} · {m.driver.phone} · {m.distanceToPickupKm} km away · ETA {m.etaMinutes} min
                              {m.driver.rating ? ` · ★ ${m.driver.rating}` : ''}
                            </p>
                          </div>
                          <button
                            disabled={assigningKey === `${s.shipment._id}-${m.vehicleId}`}
                            onClick={() => assign(s.shipment._id, m.vehicleId)}
                            className="w-full sm:w-auto min-h-[44px] sm:min-h-0 shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-primary transition hover:shadow-glow disabled:opacity-50"
                          >
                            {assigningKey === `${s.shipment._id}-${m.vehicleId}` ? 'Assigning…' : 'Assign'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* No matches at all */}
                {s.prebookMatches.length === 0 && s.idleMatches.length === 0 && (
                  <p className="mt-3 text-xs text-[#5B7A70]">{t('dashboard:auto.nomatchingvehic', "No matching vehicles found within range right now.")}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AdminPrebookings;
