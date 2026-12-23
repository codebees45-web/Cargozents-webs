import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageCircle } from 'lucide-react';
import api from '../../services/api';
import DriverTripMap from './DriverTripMap';

// Statuses where the driver is actively en route and should be able to
// see the route map and share their live GPS position.
const TRACKABLE_STATUSES = ['accepted', 'picked_up', 'in_transit'];

const STATUS_LABEL = {
  assigned: 'Awaiting your response',
  accepted: 'Accepted — head to pickup',
  picked_up: 'Picked up — en route',
  in_transit: 'In transit',
  delivered: 'Delivered',
  rejected: 'Rejected',
};

// Moving to the next status needs a code the customer gives the driver.
const CODE_FOR_STATUS = {
  accepted: { length: 4, label: 'trip.pickupPinLabel', help: 'trip.pickupPinHelp' },
  in_transit: { length: 6, label: 'trip.deliveryCodeLabel', help: 'trip.deliveryCodeHelp' },
};

const NEXT_ACTION_LABEL = {
  accepted: 'Mark picked up',
  picked_up: 'Mark in transit',
  in_transit: 'Mark delivered',
};

/**
 * Reads the driver's current GPS position if available, but never blocks
 * the action on it — tracking history is still meaningful without a
 * coordinate, so we degrade gracefully rather than failing the update.
 */
const getCoordinatesIfAvailable = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(undefined);
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve([pos.coords.longitude, pos.coords.latitude]),
      () => resolve(undefined),
      { timeout: 4000 }
    );
  });

const LoadCard = ({ shipment, onUpdated, onOpenChat }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [code, setCode] = useState('');
  const { t } = useTranslation('common');
  const codeId = useId();
  const codeSpec = CODE_FOR_STATUS[shipment.status];
  const party = shipment.shipper || shipment.customer;
  const isTrackable = TRACKABLE_STATUSES.includes(shipment.status);

  const respond = async (accept) => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch(`/shipments/${shipment._id}/respond`, { accept });
      onUpdated(data.shipment);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update this load.');
    } finally {
      setBusy(false);
    }
  };

  const advance = async () => {
    if (codeSpec && code.length !== codeSpec.length) {
      setError(t('trip.codeRequired'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const coordinates = await getCoordinatesIfAvailable();
      const body = { ...(coordinates ? { coordinates } : {}), ...(codeSpec ? { code } : {}) };
      const { data } = await api.patch(`/shipments/${shipment._id}/status`, body);
      setCode('');
      onUpdated(data.shipment);
    } catch (err) {
      const d = err.response?.data;
      setError(
        d?.attemptsLeft != null ? `${d.message} (${d.attemptsLeft} left)` : d?.message || 'Could not update this load.'
      );
    } finally {
      setBusy(false);
    }
  };

  const nextActionLabel = NEXT_ACTION_LABEL[shipment.status];

  return (
    <div className="rounded-xl border border-primary/10 bg-secondary/10 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="font-mono-ls text-[11px] text-[#5B7A70]">
            {shipment.pickup?.city} → {shipment.drop?.city}
          </p>
          <p className="mt-1 text-sm text-primary">{STATUS_LABEL[shipment.status] || shipment.status}</p>
          <p className="mt-1 text-xs text-[#5B7A70]">
            {shipment.goodsType} · {shipment.weight}kg · ₹{shipment.finalPrice || shipment.estimatedPrice}
            {shipment.isBackhaulMatch && <span className="ml-2 text-success">BACKHAUL MATCH</span>}
            {shipment.isPrebooking && <span className="ml-2 rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">PRE-BOOKED</span>}
          </p>
          {party?.name && (
            <p className="mt-1 text-xs text-muted">
              {t('trip.bookedBy', { name: party.name })}
              {party.phone && isTrackable ? ` · ${party.phone}` : ''}
            </p>
          )}
        </div>

        <div className="flex flex-wrap shrink-0 gap-2">
          {shipment.status === 'assigned' && (
            <>
              <button
                disabled={busy}
                onClick={() => respond(true)}
                className="min-h-[44px] sm:min-h-0 rounded-lg bg-accent px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
              >
                Accept
              </button>
              <button
                disabled={busy}
                onClick={() => respond(false)}
                className="min-h-[44px] sm:min-h-0 rounded-lg border border-danger/40 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs text-danger transition hover:bg-danger/10 disabled:opacity-60"
              >
                Reject
              </button>
            </>
          )}

          {codeSpec && (
            <div className="w-full sm:w-48">
              <label htmlFor={codeId} className="block text-xs font-medium text-primary">
                {t(codeSpec.label)}
              </label>
              <input
                id={codeId}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, codeSpec.length))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={codeSpec.length}
                aria-describedby={`${codeId}-help${error ? ` ${codeId}-err` : ''}`}
                aria-invalid={error ? true : undefined}
                className="mt-1 min-h-[44px] w-full rounded-lg border border-primary/20 bg-background px-3 text-base tracking-[0.3em] text-primary outline-none focus:border-primary"
              />
              <p id={`${codeId}-help`} className="mt-1 text-xs text-muted">{t(codeSpec.help)}</p>
            </div>
          )}

          {nextActionLabel && (
            <button
              disabled={busy}
              onClick={advance}
              className="min-h-[44px] sm:min-h-0 rounded-lg bg-primary px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
            >
              {busy ? 'Updating…' : nextActionLabel}
            </button>
          )}

          {shipment.status === 'delivered' && (
            <span className="rounded-lg bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">Delivered</span>
          )}

          {isTrackable && (
            <>
              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className="min-h-[44px] sm:min-h-0 rounded-lg border border-primary/20 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-primary transition hover:border-primary/40"
              >
                {showMap ? 'Hide map' : 'Route & GPS'}
              </button>
              <button
                type="button"
                onClick={() => onOpenChat(shipment._id)}
                className="inline-flex items-center min-h-[44px] sm:min-h-0 rounded-lg bg-primary/10 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20"
              >
                <MessageCircle className="mr-1 inline h-4 w-4" aria-hidden="true" />
                Chat
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p id={`${codeId}-err`} role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}

      {isTrackable && showMap && <DriverTripMap shipmentId={shipment._id} />}
    </div>
  );
};

export default LoadCard;