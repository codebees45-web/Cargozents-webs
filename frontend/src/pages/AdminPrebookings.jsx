import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, CircleCheck, RefreshCw } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import ListControls from '../components/admin/ListControls';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import api from '../services/api';
import { dateTime, rupees } from '../utils/adminFormat';

const btn =
  'inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

function TruckRow({ match, prebook, busy, onAssign }) {
  const { t } = useTranslation('common');
  const d = match.driver || {};
  const facts = [
    // A pre-booking's distance runs through the drop of the trip it is on.
    prebook
      ? t('admin.kmViaDrop', { km: match.distanceToPickupKm, city: match.currentShipmentDropCity || '—' })
      : t('admin.kmFromPickup', { km: match.distanceToPickupKm }),
    match.isBackhaulMatch ? t('admin.returnTrip') : null,
    d.rating ? t('admin.ratingShort', { rating: Number(d.rating).toFixed(1) }) : null,
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-primary/10 bg-background p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold text-primary">
          {match.registrationNumber}
          {d.name ? ` · ${d.name}` : ''}
        </p>
        <p className="mt-1 text-sm text-muted">{facts.join(' · ')}</p>
        {d.phone && (
          <a href={`tel:${d.phone}`} className="mt-1 inline-block text-sm font-semibold text-primary underline underline-offset-4">
            {d.phone}
          </a>
        )}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={onAssign}
        className={`${btn} ${prebook ? 'border border-primary/20 text-primary hover:bg-secondary' : 'bg-accent text-navy hover:brightness-95'}`}
      >
        {busy ? t('admin.assigning') : prebook ? t('admin.prebookThis') : t('admin.assign')}
      </button>
    </li>
  );
}

/**
 * Waiting jobs with trucks that are free now, or about to finish a trip
 * near the pickup and can be pre-booked. The Assign screen does the same
 * for one job; this is the across-the-board view.
 */
export default function AdminPrebookings() {
  const { t, i18n } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [suggestions, setSuggestions] = useState(null);
  const [waitingTotal, setWaitingTotal] = useState(0);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState('prebookable');
  const [assigningKey, setAssigningKey] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/shipments/prebooking-suggestions');
      setSuggestions(data.suggestions || []);
      setWaitingTotal(data.waitingTotal || 0);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Pre-booking is only allowed when asked for explicitly.
  const assign = async (shipment, match, prebook) => {
    const key = `${shipment._id}-${match.vehicleId}`;
    setAssigningKey(key);
    setError('');
    setNotice('');
    try {
      await api.patch(`/shipments/${shipment._id}/assign`, { vehicleId: match.vehicleId, ...(prebook ? { prebook: true } : {}) });
      setNotice(t('admin.assignedNotice', { reg: match.registrationNumber, from: shipment.pickupCity, to: shipment.dropCity }));
      await load();
    } catch (err) {
      setError(err?.response?.data?.message || t('admin.assignFailed'));
      if (err?.response?.status === 409) load();
    } finally {
      setAssigningKey(null);
    }
  };

  const all = suggestions || [];
  const prebookable = all.filter((s) => s.hasPrebookOption);
  const shown = filter === 'prebookable' ? prebookable : all;

  return (
    <DashboardLayout title={t('admin.prebookTitle')} subtitle={t('admin.prebookSubtitle')}>
      <div role="status" aria-live="polite" className={notice ? 'mb-4 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-primary' : 'sr-only'}>
        {notice && <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {notice}
      </div>
      {error && (
        <p role="alert" className="mb-4 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <ListControls
            filters={[
              { value: 'prebookable', label: t('admin.prebookFilter_prebookable'), count: prebookable.length },
              { value: 'all', label: t('admin.prebookFilter_all'), count: all.length },
            ]}
            filter={filter}
            onFilter={setFilter}
            filterLabel={t('admin.showOnly')}
          />
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          {t('admin.refresh')}
        </button>
      </div>

      {suggestions && waitingTotal > all.length && (
        <p className="mt-3 text-sm text-muted">{t('admin.prebookCapped', { shown: all.length, total: waitingTotal })}</p>
      )}

      <div className="mt-4">
        {failed && !suggestions ? (
          <ErrorState onRetry={load} />
        ) : !suggestions ? (
          <SkeletonList count={3} label={t('ui.loading')} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title={t(filter === 'prebookable' ? 'admin.noPrebookTitle' : 'admin.noShipmentsTitle')}
            body={t(filter === 'prebookable' ? 'admin.noPrebookBody' : 'admin.noShipments_waiting')}
          />
        ) : (
          <ul className="space-y-4">
            {shown.map((s) => {
              const sh = s.shipment;
              return (
                <li key={sh._id} className="rounded-2xl border border-primary/10 bg-secondary p-4 sm:p-5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <Link to={`/admin/shipments/${sh._id}`} className="font-display text-base font-bold text-primary underline-offset-4 hover:underline">
                        {t('admin.route', { from: sh.pickupCity || '—', to: sh.dropCity || '—' })}
                      </Link>
                      <p className="mt-1 text-sm text-muted">
                        {[
                          typeLabel(sh.vehicleRequired),
                          sh.weight ? t('ui.kg', { kg: Number(sh.weight).toLocaleString('en-IN') }) : null,
                          sh.goodsType,
                          sh.shipper?.name,
                          sh.estimatedPrice ? rupees(sh.estimatedPrice) : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      {sh.scheduledDate && <p className="mt-0.5 text-sm text-muted">{t('admin.pickupAt', { time: dateTime(sh.scheduledDate, i18n.language) })}</p>}
                    </div>
                  </div>

                  {s.prebookMatches.length > 0 && (
                    <section className="mt-4">
                      <h3 className="mb-2 text-sm font-semibold text-primary">{t('admin.prebookCandidates', { city: sh.pickupCity })}</h3>
                      <ul className="space-y-2">
                        {s.prebookMatches.map((m) => (
                          <TruckRow key={m.vehicleId} match={m} prebook busy={assigningKey === `${sh._id}-${m.vehicleId}`} onAssign={() => assign(sh, m, true)} />
                        ))}
                      </ul>
                    </section>
                  )}

                  {s.idleMatches.length > 0 && (
                    <section className="mt-4">
                      <h3 className="mb-2 text-sm font-semibold text-primary">{t('admin.freeNow', { city: sh.pickupCity })}</h3>
                      <ul className="space-y-2">
                        {s.idleMatches.map((m) => (
                          <TruckRow key={m.vehicleId} match={m} busy={assigningKey === `${sh._id}-${m.vehicleId}`} onAssign={() => assign(sh, m, false)} />
                        ))}
                      </ul>
                    </section>
                  )}

                  {s.prebookMatches.length === 0 && s.idleMatches.length === 0 && <p className="mt-3 text-sm text-primary">{t('admin.noMatchesBody')}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </DashboardLayout>
  );
}
