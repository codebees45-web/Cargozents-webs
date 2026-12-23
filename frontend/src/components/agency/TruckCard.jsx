import { useTranslation } from 'react-i18next';
import { CheckCircle2, CircleAlert, FileUp, Pause, Play, Route, Trash2 } from 'lucide-react';
import useVehicleCatalog from '../../hooks/useVehicleCatalog';
import { truckBlocker } from '../../hooks/useAgencyFleet';

const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || '';

/** Truck class name from the booking catalog, e.g. tempo -> "Pickup Truck". */
export function useTruckTypeLabel() {
  const { t } = useTranslation('common');
  const { vehicles } = useVehicleCatalog();
  return (type) => {
    const cls = vehicles.find((v) => v.vehicleType === type);
    if (cls) return t(`vehicles.${cls.name}`, { defaultValue: cls.name });
    if (type === 'refrigerated') return t('agency.typeRefrigerated');
    return type ? String(type).replace(/_/g, ' ') : '';
  };
}

/** One fleet truck with its driver and whether it can get loads. */
export default function TruckCard({ truck, drivers, trip, busy, onAssignDriver, onTogglePaused, onRemove, onUpdatePapers }) {
  const { t } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const blocker = truckBlocker(truck);
  const selectId = `driver-${truck._id}`;

  const state = trip
    ? { icon: Route, text: t('agency.onTripTo', { from: trip.pickup?.city || '—', to: trip.drop?.city || '—' }) }
    : blocker
    ? { icon: CircleAlert, text: t(`agency.blocker_${blocker}`) }
    : { icon: CheckCircle2, text: t('agency.readyForLoads') };

  return (
    <article className={`rounded-2xl bg-background p-4 ${trip ? 'border-2 border-accent' : 'border border-primary/10'}`}>
      <div className="flex items-start gap-3">
        {truck.photos?.[0] ? (
          <img src={truck.photos[0]} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-primary/10 object-cover" />
        ) : null}
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-bold text-primary">{truck.registrationNumber}</h3>
          <p className="text-sm text-muted">
            {[typeLabel(truck.type), truck.capacityWeight ? t('ui.upTo', { kg: Number(truck.capacityWeight).toLocaleString('en-IN') }) : ''].filter(Boolean).join(' · ')}
          </p>
          <p className="mt-2 flex items-start gap-2 text-sm font-medium text-primary">
            <state.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {state.text}
          </p>
          {truck.type === 'refrigerated' && <p className="mt-1 text-sm text-muted">{t('agency.refrigeratedNote')}</p>}
        </div>
      </div>

      {!truck.isVerified && onUpdatePapers && (
        <div className="mt-4 space-y-2">
          {truck.reviewNote && (
            <p className="flex gap-2 rounded-xl border border-warning/60 bg-secondary p-3 text-sm text-primary">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('agency.checksFailed', { note: truck.reviewNote })}</span>
            </p>
          )}
          <button
            type="button"
            onClick={onUpdatePapers}
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {t('agency.updatePapers')}
          </button>
        </div>
      )}

      <div className="mt-4">
        <label htmlFor={selectId} className="block text-sm font-medium text-primary">
          {t('agency.driver')}
        </label>
        <select
          id={selectId}
          value={idOf(truck.driver)}
          onChange={(e) => onAssignDriver(e.target.value)}
          disabled={busy || Boolean(trip)}
          aria-describedby={trip ? `${selectId}-hint` : undefined}
          className="mt-1 min-h-[48px] w-full rounded-xl border border-primary/15 bg-background px-3 text-base text-primary outline-none focus:border-primary disabled:opacity-60"
        >
          <option value="">{t('agency.noDriverOption')}</option>
          {drivers.map((d) => (
            <option key={d._id} value={d._id}>
              {d.name}
              {d.phone ? ` · ${d.phone}` : ''}
            </option>
          ))}
        </select>
        {trip && (
          <p id={`${selectId}-hint`} className="mt-1 text-sm text-muted">
            {t('agency.driverLockedOnTrip')}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onTogglePaused}
          disabled={busy}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {truck.isActive ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {truck.isActive ? t('agency.pauseTruck') : t('agency.resumeTruck')}
        </button>
        <button
          type="button"
          onClick={onRemove}
          disabled={busy || Boolean(trip)}
          title={trip ? t('agency.cannotRemoveOnTrip') : undefined}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-danger/40 px-4 text-sm font-semibold text-danger transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t('agency.remove')}
        </button>
        {truck.isVerified && onUpdatePapers && (
          <button
            type="button"
            onClick={onUpdatePapers}
            disabled={busy}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-primary underline-offset-4 transition hover:underline disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {t('agency.changePapers')}
          </button>
        )}
      </div>
    </article>
  );
}
