import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyRound, RotateCcw } from 'lucide-react';
import { getTripCodes, regenerateTripCode } from '../../services/shipmentService';
import Skeleton from '../ui/Skeleton';
import { ErrorState } from '../ui/ScreenStates';

const ACTIVE = ['accepted', 'picked_up', 'in_transit'];

function CodeRow({ title, help, view, onNew, busy }) {
  const { t } = useTranslation('common');
  if (!view) return null;
  return (
    <div className="rounded-2xl border border-primary/10 bg-background p-4">
      <p className="text-sm font-semibold text-primary">{title}</p>
      {view.used ? (
        <p className="mt-1 text-sm text-muted">{t('trip.codeUsed')}</p>
      ) : view.locked ? (
        <>
          <p role="alert" className="mt-1 text-sm text-danger">{t('trip.codeLocked')}</p>
          <button
            type="button"
            onClick={onNew}
            disabled={busy}
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t('trip.newCode')}
          </button>
        </>
      ) : (
        <>
          <p className="mt-2 font-display text-3xl font-bold tracking-[0.35em] text-primary" aria-live="polite">
            {view.code}
          </p>
          <p className="mt-1 text-sm text-muted">{help}</p>
        </>
      )}
    </div>
  );
}

/**
 * The customer's pickup PIN and delivery code for a trip. The server only
 * returns the delivery code after pickup, and never to the driver.
 */
export default function TripCodesCard({ shipmentId, status }) {
  const { t } = useTranslation('common');
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading'); // loading | ready | error | hidden
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setState((s) => (s === 'ready' ? s : 'loading'));
    try {
      const res = await getTripCodes(shipmentId);
      setData(res.data);
      setState('ready');
    } catch (err) {
      setState(err.response?.status === 403 ? 'hidden' : 'error');
    }
  }, [shipmentId]);

  useEffect(() => {
    if (shipmentId && ACTIVE.includes(status)) load();
  }, [shipmentId, status, load]);

  const makeNew = async (kind) => {
    setBusy(true);
    try {
      const res = await regenerateTripCode(shipmentId, kind);
      setData((d) => ({ ...d, [kind]: res.data[kind] }));
    } catch {
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!shipmentId || !ACTIVE.includes(status) || state === 'hidden') return null;

  return (
    <section aria-labelledby="trip-codes-title" className="mt-4 space-y-3">
      <h2 id="trip-codes-title" className="flex items-center gap-2 font-display text-base font-bold text-primary">
        <KeyRound className="h-5 w-5" aria-hidden="true" />
        {t('trip.yourPickupPin')} / {t('trip.yourDeliveryCode')}
      </h2>
      {state === 'loading' && (
        <div role="status" aria-label={t('trip.codesLoading')}>
          <Skeleton className="h-24 w-full" />
        </div>
      )}
      {state === 'error' && <ErrorState body={t('trip.codesError')} onRetry={load} />}
      {state === 'ready' && data && (
        <div className="grid gap-3 sm:grid-cols-2">
          <CodeRow
            title={t('trip.yourPickupPin')}
            help={t('trip.yourPickupPinHelp')}
            view={data.pickup}
            busy={busy}
            onNew={() => makeNew('pickup')}
          />
          <CodeRow
            title={t('trip.yourDeliveryCode')}
            help={t('trip.yourDeliveryCodeHelp')}
            view={data.delivery}
            busy={busy}
            onNew={() => makeNew('delivery')}
          />
        </div>
      )}
    </section>
  );
}
