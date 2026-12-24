import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MapPin, MapPinOff } from 'lucide-react';
import useLiveLocationSharing from '../../hooks/useLiveLocationSharing';
import { timeSince } from '../../utils/adminFormat';

/**
 * Lets a driver share their own phone's position for one active trip.
 * See useLiveLocationSharing for how fixes are captured, sent and paused.
 */
const LiveLocationToggle = ({ vehicleId, shipmentId }) => {
  const { t, i18n } = useTranslation('common');
  const { isSharing, status, error, lastSentAt, accuracy, toggle } = useLiveLocationSharing({
    vehicleId,
    shipmentId,
  });

  // Re-render now and then while sharing so "updated … ago" stays true.
  const [, forceTick] = useState(0);
  useEffect(() => {
    if (status !== 'active') return undefined;
    const id = setInterval(() => forceTick((n) => n + 1), 15000);
    return () => clearInterval(id);
  }, [status]);

  const ago = lastSentAt ? timeSince(lastSentAt, i18n.language) : '';
  const stale = status === 'active' && lastSentAt && Date.now() - lastSentAt.getTime() > 60000;

  let text;
  if (status === 'requesting') text = t('location.asking');
  else if (status === 'paused') text = t('location.paused');
  else if (status === 'active' && stale) text = t('location.weak', { time: ago });
  else if (status === 'active') text = ago ? t('location.sharingUpdated', { time: ago }) : t('location.sharing');
  else if (status === 'error') text = t(`location.error_${error || 'unavailable'}`);
  else text = t('location.offNote');

  const on = isSharing || status === 'paused' || status === 'requesting';

  return (
    <div className="rounded-2xl border border-primary/10 bg-background px-4 py-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-primary">{t('location.title')}</p>
          <p className="mt-1 text-sm text-primary" role="status" aria-live="polite">
            {text}
          </p>
          {status === 'active' && accuracy != null && (
            <p className="mt-0.5 text-xs text-muted">{t('location.accuracy', { m: Math.round(accuracy) })}</p>
          )}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-pressed={on}
          className={`inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition sm:w-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            on ? 'border border-primary/20 bg-secondary text-primary' : 'border border-primary/30 text-primary hover:bg-secondary'
          }`}
        >
          {on ? <MapPinOff className="h-4 w-4" aria-hidden="true" /> : <MapPin className="h-4 w-4" aria-hidden="true" />}
          {on ? t('location.stop') : t('location.share')}
        </button>
      </div>
    </div>
  );
};

export default LiveLocationToggle;
