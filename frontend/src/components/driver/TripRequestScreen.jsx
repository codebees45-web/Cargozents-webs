import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X, CircleDot, MapPin, Package, CalendarClock, Truck, Navigation, Loader2 } from 'lucide-react';
import { goodsText } from '../../utils/goods';

const Row = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3 py-3">
    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
    <div className="min-w-0">
      <p className="text-sm text-muted">{label}</p>
      <p className="font-semibold text-primary">{value}</p>
    </div>
  </div>
);

const formatWhen = (d, lng) =>
  new Date(d).toLocaleString(lng === 'en' ? 'en-IN' : lng, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * A trip request shown over everything, like a ride app. Accept is the one
 * main action; Reject hides it from this driver; Esc or X keeps it for later.
 */
export default function TripRequestScreen({ request, onAccept, onReject, onClose }) {
  const { t, i18n } = useTranslation('common');
  const [busy, setBusy] = useState(null); // 'accept' | 'reject' | null
  const [error, setError] = useState('');
  const headingRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const opener = document.activeElement;
    headingRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape' && !busy) onClose();
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = [...panelRef.current.querySelectorAll('button:not([disabled]),a[href]')];
      if (!items.length) return;
      const [first, last] = [items[0], items[items.length - 1]];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, [busy, onClose]);

  const s = request.shipment;
  const fare = s.finalPrice ?? s.estimatedPrice;

  const run = async (which, fn) => {
    setBusy(which);
    setError('');
    try {
      await fn(request);
    } catch (err) {
      setError(err.response?.data?.message || t('driver.actionFailed'));
      setBusy(null);
    }
  };

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-request-title"
      className="fixed inset-0 z-[90] flex flex-col bg-background"
    >
      <header className="flex items-center justify-between gap-2 border-b border-primary/10 px-4 pb-3 pt-safe">
        <h2 ref={headingRef} id="trip-request-title" tabIndex={-1} className="pt-3 font-display text-xl font-bold text-primary outline-none">
          {t('driver.requestTitle')}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={Boolean(busy)}
          aria-label={t('driver.later')}
          className="mt-3 flex h-11 w-11 items-center justify-center rounded-lg text-primary hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto max-w-lg">
          {typeof fare === 'number' && (
            <div className="rounded-3xl bg-secondary p-5 text-center">
              <p className="text-sm font-medium text-primary">{t('driver.fare')}</p>
              <p className="mt-1 font-display text-4xl font-bold text-primary">₹{fare.toLocaleString('en-IN')}</p>
            </div>
          )}

          <p className="mt-4 flex flex-wrap gap-2 text-sm">
            {request.kind === 'assignment' && (
              <span className="rounded-full border border-primary/15 px-3 py-1 font-semibold text-primary">{t('driver.assignedByAdmin')}</span>
            )}
            {typeof request.distanceToPickupKm === 'number' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-primary/15 px-3 py-1 font-semibold text-primary">
                <Navigation className="h-4 w-4" aria-hidden="true" />
                {t('driver.toPickup', { km: request.distanceToPickupKm })}
              </span>
            )}
            {request.isBackhaulMatch && (
              <span className="rounded-full border border-primary/15 px-3 py-1 font-semibold text-primary">{t('driver.onWayBack')}</span>
            )}
          </p>

          <div className="mt-2 divide-y divide-primary/10">
            <Row icon={CircleDot} label={t('driver.pickupStop')} value={[s.pickup?.city, s.pickup?.address].filter(Boolean).join(' · ')} />
            <Row icon={MapPin} label={t('driver.dropStop')} value={[s.drop?.city, s.drop?.address].filter(Boolean).join(' · ')} />
            <Row icon={Package} label={t('driver.load')} value={`${goodsText(t, s)} · ${Number(s.weight || 0).toLocaleString('en-IN')} kg`} />
            {s.scheduledDate && <Row icon={CalendarClock} label={t('driver.pickupTime')} value={formatWhen(s.scheduledDate, i18n.language)} />}
            {request.registrationNumber && <Row icon={Truck} label={t('driver.truck')} value={request.registrationNumber} />}
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-danger/30 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}
        </div>
      </div>

      <footer className="border-t border-primary/10 px-4 pb-safe pt-3">
        <div className="mx-auto flex max-w-lg gap-2 pb-3">
          <button
            type="button"
            onClick={() => run('reject', onReject)}
            disabled={Boolean(busy)}
            className="min-h-[56px] flex-1 rounded-xl border-2 border-primary/20 text-base font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {busy === 'reject' ? <Loader2 className="mx-auto h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : t('driver.reject')}
          </button>
          <button
            type="button"
            onClick={() => run('accept', onAccept)}
            disabled={Boolean(busy)}
            aria-busy={busy === 'accept' || undefined}
            className="inline-flex min-h-[56px] flex-[2] items-center justify-center gap-2 rounded-xl bg-accent text-lg font-bold text-navy transition hover:brightness-95 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {busy === 'accept' && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {busy === 'accept' ? t('driver.accepting') : t('driver.accept')}
          </button>
        </div>
      </footer>
    </div>,
    document.body
  );
}
