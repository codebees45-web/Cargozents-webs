import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, CircleAlert, MessageCircle, RotateCcw, Route, Star, Truck, Undo2, XCircle } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import CargozentsMap from '../components/common/CargozentsMap';
import ChatPanel from '../components/chat/ChatPanel';
import ConfirmSheet from '../components/admin/ConfirmSheet';
import PersonCard from '../components/ui/PersonCard';
import StatusBadge from '../components/ui/StatusBadge';
import StickyActionBar from '../components/ui/StickyActionBar';
import Skeleton, { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import api from '../services/api';
import { bookerOf, dateTime, rupees, timeSince } from '../utils/adminFormat';
import { formatLocationFreshness } from '../utils/locationFreshness';

const ASSIGNABLE = ['requested', 'rejected'];
const CHAT_OK = ['assigned', 'accepted', 'picked_up', 'in_transit'];
const latLng = (coords) =>
  Array.isArray(coords) && coords.length === 2 && !(coords[0] === 0 && coords[1] === 0) ? { lat: coords[1], lng: coords[0] } : null;
/** Road distance to the pickup. For a pre-booking it is counted through the truck's current drop. */
const kmText = (t, m) =>
  m.isPrebooking
    ? t('admin.kmViaDrop', { km: m.distanceToPickupKm, city: m.currentShipmentDropCity || '—' })
    : t('admin.kmFromPickup', { km: m.distanceToPickupKm });

/** Why no truck matched, in words, from the server's diagnosis. */
function NoMatch({ diagnosis, typeName, weight, onRetry }) {
  const { t } = useTranslation('common');
  const c = diagnosis?.counts || {};
  const text = {
    noTrucksOfType: t('admin.why_noTrucksOfType', { type: typeName }),
    tooHeavy: t('admin.why_tooHeavy', { type: typeName, kg: Number(weight || 0).toLocaleString('en-IN') }),
    noDriver: t('admin.why_noDriver', { count: c.canCarry || 0 }),
    driversOffline: t('admin.why_driversOffline', { count: c.withDriver || 0 }),
    noLocation: t('admin.why_noLocation', { count: c.online || 0 }),
    tooFar: t('admin.why_tooFar', { radius: diagnosis?.radiusKm || 60, km: diagnosis?.nearestKm ?? '—' }),
    allBusy: t('admin.why_allBusy', { count: c.inRange || 0 }),
  }[diagnosis?.reason];

  return (
    <div className="rounded-2xl border border-primary/15 bg-background p-5">
      <h3 className="flex items-center gap-2 font-display text-base font-semibold text-primary">
        <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
        {t('admin.noMatchesTitle')}
      </h3>
      <p className="mt-2 text-base text-primary">{text || t('admin.noMatchesBody')}</p>
      <p className="mt-2 text-sm text-muted">{t('admin.noMatchesHelp')}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        {t('admin.checkAgain')}
      </button>
    </div>
  );
}

function MatchCard({ m, selected, onSelect, typeName }) {
  const { t } = useTranslation('common');
  const freshness = m.location
    ? formatLocationFreshness({ currentLocation: { coordinates: m.location }, locationUpdatedAt: m.locationUpdatedAt, isSharingLocation: m.isSharingLocation })
    : null;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={`w-full rounded-2xl bg-background p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        selected ? 'border-2 border-primary' : 'border border-primary/15 hover:border-primary/40'
      }`}
    >
      <span className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-primary bg-primary' : 'border-primary/40'}`}
        >
          {selected && <span className="h-2 w-2 rounded-full bg-background" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="font-display text-lg font-bold text-primary">{m.registrationNumber}</span>
            <span className="text-sm font-semibold text-primary">{kmText(t, m)}</span>
          </span>
          <span className="block text-sm text-muted">
            {typeName} · {t('ui.upTo', { kg: Number(m.capacityWeight || 0).toLocaleString('en-IN') })}
            {m.agency?.name ? ` · ${m.agency.name}` : ''}
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-primary">
            <span className="font-medium">{m.driver.name}</span>
            {m.driver.reviewsCount > 0 && (
              <span className="inline-flex items-center gap-1 text-muted">
                <Star className="h-4 w-4" aria-hidden="true" />
                {t('admin.rating', { rating: Number(m.driver.rating).toFixed(1), count: m.driver.reviewsCount })}
              </span>
            )}
          </span>
          {m.isPrebooking && (
            <span className="mt-1 flex items-start gap-2 text-sm text-primary">
              <Route className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('admin.prebookNote', { city: m.currentShipmentDropCity || '—' })}
            </span>
          )}
          {m.isBackhaulMatch && !m.isPrebooking && (
            <span className="mt-1 flex items-start gap-2 text-sm text-primary">
              <Undo2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('admin.returnTrip')}
            </span>
          )}
          {m.declined && (
            <span className="mt-1 flex items-start gap-2 text-sm text-primary">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('admin.declinedBefore')}
            </span>
          )}
          {freshness && <span className="mt-1 block text-sm text-muted">{freshness.text}</span>}
        </span>
      </span>
    </button>
  );
}

/**
 * One job: who booked it, the trucks that can take it beside a map, and
 * one button to assign the chosen truck.
 */
export default function AdminAssign() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [shipment, setShipment] = useState(null);
  const [failed, setFailed] = useState(null);
  const [matches, setMatches] = useState(null); // { list, diagnosis } | null while loading
  const [matchError, setMatchError] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [nextId, setNextId] = useState(undefined);
  const [chatOpen, setChatOpen] = useState(false);
  const [payConfirm, setPayConfirm] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');
  const closePay = useCallback(() => {
    setPayConfirm(false);
    setPayError('');
  }, []);

  const loadShipment = useCallback(async () => {
    try {
      const { data } = await api.get(`/shipments/${id}`);
      setShipment(data.shipment);
      setFailed(null);
      return data.shipment;
    } catch (err) {
      setFailed(err?.response?.status === 404 ? 'missing' : err?.response?.status === 403 ? 'forbidden' : 'error');
      return null;
    }
  }, [id]);

  const loadMatches = useCallback(async () => {
    setMatches(null);
    setMatchError(false);
    try {
      const { data } = await api.get(`/shipments/${id}/matches`);
      setMatches({ list: data.matches || [], diagnosis: data.diagnosis });
      setSelectedId((prev) => (data.matches || []).find((m) => String(m.vehicleId) === prev)?.vehicleId ?? data.matches?.[0]?.vehicleId ?? null);
    } catch {
      setMatchError(true);
    }
  }, [id]);

  useEffect(() => {
    setShipment(null);
    setMatches(null);
    setSelectedId(null);
    setAssignError('');
    setNextId(undefined);
    loadShipment().then((s) => {
      if (s && ASSIGNABLE.includes(s.status)) loadMatches();
    });
  }, [loadShipment, loadMatches]);

  const assignable = shipment && ASSIGNABLE.includes(shipment.status);
  const selected = matches?.list.find((m) => String(m.vehicleId) === String(selectedId)) || null;

  // Once assigned, find the next job waiting so the admin can keep going.
  useEffect(() => {
    if (!shipment || assignable || nextId !== undefined) return;
    api
      .get('/admin/shipments', { params: { view: 'waiting', page: 1, limit: 2 } })
      .then(({ data }) => setNextId((data.shipments || []).find((s) => s._id !== id)?._id || null))
      .catch(() => setNextId(null));
  }, [shipment, assignable, nextId, id]);

  const assign = async () => {
    if (!selected) return;
    setAssigning(true);
    setAssignError('');
    try {
      const { data } = await api.patch(`/shipments/${id}/assign`, { vehicleId: selected.vehicleId, prebook: selected.isPrebooking || undefined });
      setShipment((prev) => ({ ...prev, ...data.shipment }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setAssignError(err?.response?.data?.message || t('admin.assignFailed'));
      if (err?.response?.status === 409) {
        const s = await loadShipment();
        if (s && ASSIGNABLE.includes(s.status)) loadMatches();
      }
    } finally {
      setAssigning(false);
    }
  };

  const typeName = shipment ? typeLabel(shipment.vehicleRequired) : '';
  const pickup = latLng(shipment?.pickup?.location?.coordinates);
  const drop = latLng(shipment?.drop?.location?.coordinates);

  const markers = useMemo(() => {
    const list = [];
    if (pickup) list.push({ id: 'pickup', type: 'pickup', ...pickup, label: t('admin.pickupIn', { city: shipment.pickup.city }) });
    if (drop) list.push({ id: 'drop', type: 'drop', ...drop, label: t('admin.dropIn', { city: shipment.drop.city }) });
    (matches?.list || []).forEach((m) => {
      const p = latLng(m.location);
      if (p) list.push({ id: String(m.vehicleId), isVehicle: true, selected: String(m.vehicleId) === String(selectedId), ...p, label: m.registrationNumber });
    });
    return list;
  }, [pickup, drop, matches, selectedId, shipment, t]);

  const booker = bookerOf(shipment);
  const title = shipment ? t('admin.route', { from: shipment.pickup?.city || '—', to: shipment.drop?.city || '—' }) : t('admin.assignTitle');

  const back = (
    <Link to="/admin/shipments" className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {t('admin.backToShipments')}
    </Link>
  );

  if (failed) {
    return (
      <DashboardLayout title={t('admin.assignTitle')}>
        {back}
        <ErrorState
          title={failed === 'missing' ? t('admin.shipmentMissing') : undefined}
          body={failed === 'forbidden' ? t('admin.notAdmin') : undefined}
          onRetry={failed === 'missing' ? undefined : loadShipment}
        />
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout title={title} subtitle={shipment ? t(shipment.source === 'freight' ? 'admin.freightBooking' : 'admin.shipment') : ''}>
      {back}
      {!shipment ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <SkeletonList count={3} label={t('ui.loading')} />
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start lg:gap-6">
          <div className="space-y-4">
            <section aria-label={t('admin.jobDetails')} className="rounded-2xl border border-primary/10 bg-background p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge status={shipment.status} />
                <span className="text-sm text-muted">{t('admin.waitingSince', { time: timeSince(shipment.createdAt, i18n.language) })}</span>
              </div>
              {shipment.needsAdmin && assignable && (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-secondary p-3 text-sm font-medium text-primary">
                  <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {t('admin.needsYouBody')}
                </p>
              )}
              <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted">{t('admin.pickup')}</dt>
                  <dd className="text-primary">{[shipment.pickup?.address, shipment.pickup?.city].filter(Boolean).join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('admin.drop')}</dt>
                  <dd className="text-primary">{[shipment.drop?.address, shipment.drop?.city].filter(Boolean).join(', ')}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('admin.colLoad')}</dt>
                  <dd className="text-primary">
                    {[typeName, `${Number(shipment.weight || 0).toLocaleString('en-IN')} kg`, shipment.goodsType].filter(Boolean).join(' · ')}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t('admin.pickupTime')}</dt>
                  <dd className="text-primary">
                    {dateTime(shipment.scheduledDate, i18n.language)}
                    {shipment.scheduledTime ? ` · ${shipment.scheduledTime}` : ''}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t('admin.colBooker')}</dt>
                  <dd className="text-primary">
                    {booker?.name || '—'}
                    {booker?.phone && (
                      <>
                        {' · '}
                        <a href={`tel:${booker.phone}`} className="underline underline-offset-4">
                          {booker.phone}
                        </a>
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted">{t(shipment.finalPrice ? 'admin.finalPrice' : 'admin.estimate')}</dt>
                  <dd className="text-primary">{shipment.finalPrice || shipment.estimatedPrice ? rupees(shipment.finalPrice || shipment.estimatedPrice) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-muted">{t('admin.customerPayment')}</dt>
                  <dd className="text-primary">
                    {shipment.order
                      ? t('admin.paymentOnline')
                      : shipment.deliveryPaymentStatus === 'paid'
                        ? t('admin.paymentRecorded', { time: dateTime(shipment.deliveryPaidAt, i18n.language) })
                        : t('admin.paymentNotRecorded')}
                  </dd>
                </div>
              </dl>
              {!shipment.order && shipment.deliveryPaymentStatus !== 'paid' && shipment.status !== 'cancelled' && (
                <button
                  type="button"
                  onClick={() => setPayConfirm(true)}
                  className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {t('admin.markCustomerPaid')}
                </button>
              )}
            </section>

            {assignable ? (
              <section aria-labelledby="matches-heading">
                <h2 id="matches-heading" className="font-display text-lg font-semibold text-primary">
                  {t('admin.matchesTitle')}
                </h2>
                <p className="mt-1 text-sm text-muted">{t('admin.matchesHelp')}</p>
                {assignError && (
                  <p role="alert" className="mt-3 rounded-xl border border-danger/40 p-3 text-sm text-danger">
                    {assignError}
                  </p>
                )}
                <div className="mt-3">
                  {matchError ? (
                    <ErrorState onRetry={loadMatches} />
                  ) : !matches ? (
                    <SkeletonList count={3} label={t('admin.findingTrucks')} />
                  ) : matches.list.length === 0 ? (
                    <NoMatch diagnosis={matches.diagnosis} typeName={typeName} weight={shipment.weight} onRetry={loadMatches} />
                  ) : (
                    <ul className="space-y-3">
                      {matches.list.map((m) => (
                        <li key={m.vehicleId}>
                          <MatchCard m={m} typeName={typeLabel(m.type)} selected={String(m.vehicleId) === String(selectedId)} onSelect={() => setSelectedId(m.vehicleId)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            ) : (
              <section aria-labelledby="assigned-heading" className="space-y-3">
                <h2 id="assigned-heading" className="flex items-center gap-2 font-display text-lg font-semibold text-primary">
                  {shipment.status === 'cancelled' ? (
                    <XCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  {t(shipment.status === 'assigned' ? 'admin.assignedTitle' : shipment.status === 'cancelled' ? 'admin.cancelledTitle' : 'admin.takenTitle')}
                </h2>
                {shipment.status === 'assigned' && <p className="text-base text-primary">{t('admin.assignedBody')}</p>}
                {shipment.assignedDriver && (
                  <PersonCard
                    name={shipment.assignedDriver.name}
                    subtitle={[shipment.assignedVehicle?.registrationNumber, shipment.assignedVehicle ? typeLabel(shipment.assignedVehicle.type) : ''].filter(Boolean).join(' · ')}
                    phone={shipment.assignedDriver.phone}
                    onChat={CHAT_OK.includes(shipment.status) ? () => setChatOpen(true) : undefined}
                  />
                )}
                {shipment.isPrebooking && <p className="text-sm text-muted">{t('admin.prebookedNote')}</p>}
                {CHAT_OK.includes(shipment.status) && !shipment.assignedDriver && (
                  <button
                    type="button"
                    onClick={() => setChatOpen(true)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {t('admin.chat')}
                  </button>
                )}
              </section>
            )}
          </div>

          <div className="mt-4 lg:sticky lg:top-24 lg:mt-0">
            <CargozentsMap
              markers={markers}
              route={pickup && drop ? [[pickup.lat, pickup.lng], [drop.lat, drop.lng]] : null}
              routeDashed
              height="min(60vh, 560px)"
              zoom={9}
              onMarkerClick={(markerId) => {
                if (matches?.list.some((m) => String(m.vehicleId) === markerId)) setSelectedId(markerId);
              }}
            />
            <p className="mt-2 flex items-center gap-2 text-sm text-muted">
              <Truck className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('admin.mapNote')}
            </p>
          </div>
        </div>
      )}

      {assignable && matches?.list.length > 0 && (
        <StickyActionBar
          primary={{
            label: selected ? t('admin.assignTruck', { reg: selected.registrationNumber }) : t('admin.chooseTruck'),
            onClick: assign,
            disabled: !selected,
            loading: assigning,
          }}
        >
          {selected && <span>{t('admin.assignSummary', { name: selected.driver.name, distance: kmText(t, selected) })}</span>}
        </StickyActionBar>
      )}
      {shipment && !assignable && nextId && (
        <StickyActionBar primary={{ label: t('admin.nextJob'), onClick: () => navigate(`/admin/shipments/${nextId}`) }} />
      )}

      <ConfirmSheet
        open={payConfirm}
        title={t('admin.markPaidTitle')}
        confirmLabel={t('admin.markCustomerPaid')}
        busy={paying}
        error={payError}
        onClose={closePay}
        onConfirm={async () => {
          setPaying(true);
          setPayError('');
          try {
            await api.patch(`/admin/shipments/${id}/payment`);
            await loadShipment();
            closePay();
          } catch (err) {
            setPayError(err?.response?.data?.message || t('admin.decisionFailed'));
          } finally {
            setPaying(false);
          }
        }}
      >
        <p className="text-sm text-primary">{t('admin.markPaidBody')}</p>
      </ConfirmSheet>
      {chatOpen && <ChatPanel shipmentId={id} onClose={() => setChatOpen(false)} />}
    </DashboardLayout>
  );
}
