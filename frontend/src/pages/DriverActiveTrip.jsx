import { useCallback, useEffect, useId, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleDot, MapPin, Navigation, StickyNote } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import DriverTripMap from '../components/common/DriverTripMap';
import WebRTCCallModal from '../components/common/WebRTCCallModal';
import ShipmentChatWidget from '../components/chat/ShipmentChatWidget';
import PersonCard from '../components/ui/PersonCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import StatusBadge from '../components/ui/StatusBadge';
import Skeleton, { SkeletonText } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';
import useIncomingCalls from '../hooks/useIncomingCalls';
import useOnlineStatus from '../hooks/useOnlineStatus';
import { ACTIVE } from '../hooks/useDriverJobs';
import { goodsText } from '../utils/goods';

// What the driver does next at each status, and the code it needs.
const STEP = {
  accepted: { head: 'driver.headPickup', action: 'driver.confirmPickup', stop: 'pickup', code: { length: 4, label: 'driver.enterPin', help: 'driver.enterPinHelp' } },
  picked_up: { head: 'driver.headStart', action: 'driver.startTrip', stop: 'drop' },
  in_transit: { head: 'driver.headDrop', action: 'driver.confirmDelivery', stop: 'drop', code: { length: 6, label: 'driver.enterOtp', help: 'driver.enterOtpHelp' } },
};

const hasPoint = (c) => Array.isArray(c) && c.length === 2 && !(c[0] === 0 && c[1] === 0);
const directionsUrl = (place) => {
  const c = place?.location?.coordinates;
  const dest = hasPoint(c) ? `${c[1]},${c[0]}` : encodeURIComponent([place?.address, place?.city].filter(Boolean).join(', '));
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
};

// GPS for the tracking history if the phone gives it quickly; never blocks the update.
const coordsIfAvailable = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(undefined);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve([p.coords.longitude, p.coords.latitude]),
      () => resolve(undefined),
      { timeout: 4000 }
    );
  });

/** Everything for the trip under way on one screen. */
export default function DriverActiveTrip() {
  const { id } = useParams();
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const online = useOnlineStatus();
  const codeId = useId();

  const [shipment, setShipment] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error | notfound
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const { incomingCall, clearCall } = useIncomingCalls(shipment && ACTIVE.includes(shipment.status) ? [shipment._id] : []);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/shipments/${id}`);
      setShipment(data.shipment);
      setState('ready');
    } catch (err) {
      const s = err.response?.status;
      setState((prev) => (prev === 'ready' ? prev : s === 403 || s === 404 ? 'notfound' : 'error'));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const step = STEP[shipment?.status];
  const spec = step?.code;

  // A fresh step starts with an empty code box.
  useEffect(() => {
    setCode('');
    setCodeError('');
  }, [shipment?.status]);

  const advance = async () => {
    if (spec && code.length !== spec.length) {
      setCodeError(t('trip.codeRequired'));
      requestAnimationFrame(() => document.getElementById(codeId)?.focus());
      return;
    }
    setBusy(true);
    setCodeError('');
    try {
      const coordinates = await coordsIfAvailable();
      const { data } = await api.patch(`/shipments/${id}/status`, {
        ...(coordinates ? { coordinates } : {}),
        ...(spec ? { code } : {}),
      });
      setShipment((prev) => ({ ...prev, ...data.shipment, customer: prev?.customer, shipper: prev?.shipper }));
      // Phones and names come back only from the full view; refresh it.
      load();
    } catch (err) {
      const d = err.response?.data;
      if (err.response?.status === 423) setCodeError(t('driver.codeLocked'));
      else if (d?.attemptsLeft != null) setCodeError(t('driver.codeWrong', { count: d.attemptsLeft }));
      else setCodeError(d?.message || t('driver.actionFailed'));
      requestAnimationFrame(() => document.getElementById(codeId)?.focus());
    } finally {
      setBusy(false);
    }
  };

  const party = shipment?.customer || shipment?.shipper;
  const stop = step ? shipment[step.stop] : null;
  const showReceiver = ['picked_up', 'in_transit'].includes(shipment?.status) && shipment?.drop?.contactName;
  const headline =
    shipment?.status === 'delivered'
      ? t('driver.headDone')
      : ['cancelled', 'rejected'].includes(shipment?.status)
      ? t('driver.headCancelled')
      : step
      ? t(step.head)
      : '';

  return (
    <DashboardLayout title={t('driver.tripTitle')} backTo="/driver/dashboard" showMobileTitle={false}>
      <div className="mx-auto max-w-2xl">
        {state === 'loading' && (
          <div role="status" className="space-y-4">
            <span className="sr-only">{t('ui.loading')}</span>
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-[40dvh] w-full rounded-3xl" />
            <SkeletonText lines={3} />
          </div>
        )}
        {state === 'error' && <ErrorState onRetry={load} />}
        {state === 'notfound' && <ErrorState title={t('driver.tripNotFound')} body=" " />}

        {state === 'ready' && shipment && (
          <div className="space-y-5">
            <header>
              <StatusBadge status={shipment.status} />
              <h1 className="mt-2 font-display text-2xl font-bold text-primary" aria-live="polite">
                {headline}
              </h1>
              <p className="mt-1 text-sm text-muted">
                {shipment.pickup?.city} → {shipment.drop?.city} · {goodsText(t, shipment)} · {Number(shipment.weight || 0).toLocaleString('en-IN')} kg
              </p>
            </header>

            {stop && (
              <section className="flex items-start gap-3 rounded-3xl border border-primary/10 bg-background p-4">
                {step.stop === 'pickup' ? (
                  <CircleDot className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                ) : (
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-muted">{step.stop === 'pickup' ? t('driver.pickupStop') : t('driver.dropStop')}</p>
                  <p className="font-semibold text-primary">{stop.address}</p>
                  <p className="text-sm text-muted">{[stop.city, stop.pincode].filter(Boolean).join(' · ')}</p>
                </div>
                <a
                  href={directionsUrl(stop)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('driver.navigateTo', { place: stop.city || stop.address })}
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-xl border-2 border-primary/20 px-3 text-sm font-semibold text-primary hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Navigation className="h-5 w-5" aria-hidden="true" />
                  {t('driver.navigate')}
                </a>
              </section>
            )}

            {ACTIVE.includes(shipment.status) && party?.name && !showReceiver && (
              <PersonCard name={party.name} subtitle={t('driver.customer')} phone={party.phone} onChat={() => setChatOpen(true)} />
            )}
            {showReceiver && (
              <PersonCard
                name={shipment.drop.contactName}
                subtitle={t('driver.receiver')}
                phone={shipment.drop.contactPhone}
                onChat={party?.name ? () => setChatOpen(true) : undefined}
              />
            )}

            {shipment.specialInstructions && (
              <section className="flex gap-3 rounded-2xl bg-secondary p-4">
                <StickyNote className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-primary">{t('driver.notes')}</p>
                  <p className="text-sm text-primary">{shipment.specialInstructions}</p>
                </div>
              </section>
            )}

            {spec && (
              <section>
                <label htmlFor={codeId} className="block font-display text-lg font-semibold text-primary">
                  {t(spec.label)}
                </label>
                <p id={`${codeId}-help`} className="mt-1 text-sm text-muted">
                  {t(spec.help)}
                </p>
                <input
                  id={codeId}
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.replace(/\D/g, '').slice(0, spec.length));
                    setCodeError('');
                  }}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="one-time-code"
                  enterKeyHint="done"
                  maxLength={spec.length}
                  aria-invalid={codeError ? true : undefined}
                  aria-describedby={`${codeId}-help${codeError ? ` ${codeId}-err` : ''}`}
                  className={`mt-2 min-h-[64px] w-full rounded-2xl border-2 bg-background px-4 text-center font-display text-3xl font-bold tracking-[0.5em] text-primary outline-none focus:border-primary ${
                    codeError ? 'border-danger' : 'border-primary/20'
                  }`}
                />
                {codeError && (
                  <p id={`${codeId}-err`} role="alert" className="mt-2 text-sm text-danger">
                    {codeError}
                  </p>
                )}
              </section>
            )}

            {ACTIVE.includes(shipment.status) && <DriverTripMap shipmentId={shipment._id} />}

            {step ? (
              <StickyActionBar
                primary={{
                  label: t(step.action),
                  onClick: advance,
                  loading: busy,
                  disabled: !online || (spec && code.length !== spec.length),
                }}
              />
            ) : (
              <StickyActionBar primary={{ label: t('driver.backHome'), onClick: () => navigate('/driver/dashboard') }} />
            )}
          </div>
        )}
      </div>

      {shipment && ACTIVE.includes(shipment.status) && (
        <ShipmentChatWidget shipmentId={shipment._id} open={chatOpen} onOpenChange={setChatOpen} hideLauncher />
      )}
      {incomingCall && (
        <WebRTCCallModal
          isOpen
          onClose={clearCall}
          roomId={incomingCall.roomId}
          isInitiator={false}
          incomingCallData={incomingCall}
          callerName={incomingCall.callerName || t('driver.customer')}
        />
      )}
    </DashboardLayout>
  );
}
