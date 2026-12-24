import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ChevronRight, Undo2 } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import api from '../services/api';
import { dateTime } from '../utils/adminFormat';

/**
 * Return loads for a driver: mark the truck as driving back empty (admins
 * see it and the truck ranks higher for nearby jobs), and see any job
 * booked to start after the current trip.
 */
export default function DriverPrebooking() {
  const { t, i18n } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [loads, setLoads] = useState(null);
  const [failed, setFailed] = useState(false);
  const [empty, setEmpty] = useState(null); // null until the truck is read
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    const [mine, truck] = await Promise.allSettled([api.get('/shipments/assigned-to-me'), api.get('/drivers/my-vehicle')]);
    if (mine.status === 'fulfilled') setLoads(mine.value.data.shipments || []);
    else setFailed(true);
    setEmpty(truck.status === 'fulfilled' && truck.value.data.vehicle ? Boolean(truck.value.data.vehicle.isOnEmptyReturn) : null);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const toggle = async () => {
    const next = !empty;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      await api.patch('/drivers/empty-return', { isOnEmptyReturn: next });
      setEmpty(next);
      setNotice(t(next ? 'prebook.emptyOnSaved' : 'prebook.emptyOffSaved'));
    } catch (err) {
      setError(err?.response?.data?.message || t('prebook.emptyFailed'));
    } finally {
      setSaving(false);
    }
  };

  const booked = (loads || []).filter((s) => s.status === 'assigned' && s.isPrebooking);

  return (
    <DashboardLayout title={t('prebook.driverTitle')} subtitle={t('prebook.driverSubtitle')}>
      <div className="mx-auto max-w-2xl space-y-6">
        <section aria-labelledby="empty-heading" className="rounded-2xl border border-primary/10 bg-background p-4">
          <h2 id="empty-heading" className="flex items-center gap-2 font-display text-base font-semibold text-primary">
            <Undo2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {t(empty ? 'prebook.emptyOnTitle' : 'prebook.emptyOffTitle')}
          </h2>
          <p className="mt-1 text-sm text-primary">{t(empty ? 'prebook.emptyOnBody' : 'prebook.emptyOffBody')}</p>
          {empty === null && loads !== null ? (
            <p className="mt-3 text-sm text-muted">{t('prebook.noVehicle')}</p>
          ) : (
            <button
              type="button"
              onClick={toggle}
              disabled={saving || empty === null}
              aria-pressed={Boolean(empty)}
              aria-busy={saving || undefined}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
            >
              {t(empty ? 'prebook.emptyTurnOff' : 'prebook.emptyTurnOn')}
            </button>
          )}
          <p role="status" aria-live="polite" className={notice ? 'mt-2 text-sm font-medium text-primary' : 'sr-only'}>
            {notice}
          </p>
          {error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {error}
            </p>
          )}
        </section>

        <section aria-labelledby="booked-heading">
          <h2 id="booked-heading" className="font-display text-base font-semibold text-primary">
            {t('prebook.prebookedTitle')}
          </h2>
          <div className="mt-3">
            {failed && !loads ? (
              <ErrorState onRetry={load} />
            ) : !loads ? (
              <SkeletonList count={1} label={t('ui.loading')} />
            ) : booked.length === 0 ? (
              <p className="rounded-2xl bg-secondary p-4 text-sm text-primary">{t('prebook.prebookedNone')}</p>
            ) : (
              <ul className="space-y-3">
                {booked.map((s) => (
                  <li key={s._id} className="rounded-2xl border border-primary/10 bg-background p-4">
                    <h3 className="font-display text-base font-semibold text-primary">
                      {t('admin.route', { from: s.pickup?.city || '—', to: s.drop?.city || '—' })}
                    </h3>
                    <p className="mt-0.5 text-sm text-muted">
                      {[typeLabel(s.vehicleRequired), s.weight ? t('ui.kg', { kg: Number(s.weight).toLocaleString('en-IN') }) : '', s.goodsType]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {s.scheduledDate && (
                      <p className="mt-1 flex items-center gap-2 text-sm text-primary">
                        <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {t('prebook.pickupOn', { date: dateTime(s.scheduledDate, i18n.language) })}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-primary">{t('prebook.prebookedBody')}</p>
                    <Link
                      to="/driver/dashboard"
                      className="mt-2 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-primary underline underline-offset-4"
                    >
                      {t('prebook.goHome')}
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
