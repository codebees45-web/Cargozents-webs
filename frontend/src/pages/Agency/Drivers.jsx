import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Route, Search, Star, Trash2, Truck, Users } from 'lucide-react';
import EmptyState from '../../components/common/EmptyState';
import BottomSheet from '../../components/ui/BottomSheet';
import PersonCard from '../../components/ui/PersonCard';
import StickyActionBar from '../../components/ui/StickyActionBar';
import Field from '../../components/booking/Field';
import { SkeletonList } from '../../components/ui/Skeleton';
import { ErrorState } from '../../components/ui/ScreenStates';
import useAgencyFleet from '../../hooks/useAgencyFleet';
import { lookupDriverByPhone, addAgencyDriver, removeAgencyDriver } from '../../services/agencyService';
import { flash } from '../../utils/flash';

const PHONE = /^[6-9]\d{9}$/;

/** Approval state of a driver's account, as a key under agency.account_*. */
const accountState = (d) => (d.isSuspended ? 'suspended' : d.isApproved ? 'approved' : 'pending');

/** The agency's drivers: which truck each one drives and what they are doing now. */
export default function AgencyDrivers() {
  const { t } = useTranslation('common');
  const { loading, failed, reload, drivers, truckByDriver, activeTripByTruck, setList } = useAgencyFleet();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [removing, setRemoving] = useState(false);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return drivers;
    return drivers.filter((d) => d.name?.toLowerCase().includes(q) || String(d.phone || '').includes(q));
  }, [drivers, query]);

  const remove = async () => {
    const driver = removeTarget;
    setRemoving(true);
    try {
      await removeAgencyDriver(driver._id);
      setList('drivers', (list) => list.filter((d) => d._id !== driver._id));
      // The server also takes them off their truck.
      setList('trucks', (list) => list.map((tr) => (String(tr.driver?._id || tr.driver) === driver._id ? { ...tr, driver: null } : tr)));
      setRemoveTarget(null);
      flash.success(t('agency.driverRemoved', { name: driver.name }));
    } catch (err) {
      flash.error(err?.response?.data?.message || t('agency.driverRemoveFailed'));
    } finally {
      setRemoving(false);
    }
  };

  const added = (driver) => {
    setList('drivers', (list) => [driver, ...list.filter((d) => d._id !== driver._id)]);
    setAdding(false);
    flash.success(t('agency.driverAdded', { name: driver.name }));
  };

  if (loading) return <SkeletonList count={3} label={t('ui.loading')} />;
  if (failed) return <ErrorState body={failed === 'forbidden' ? t('agency.notAgency') : undefined} onRetry={reload} />;

  return (
    <div className="mx-auto max-w-2xl">
      {drivers.length === 0 ? (
        <EmptyState icon={Users} title={t('agency.noDriversTitle')} body={t('agency.noDriversBody')} />
      ) : (
        <>
          {drivers.length > 5 && (
            <div className="relative">
              <label htmlFor="driver-search" className="sr-only">
                {t('agency.searchDrivers')}
              </label>
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                id="driver-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('agency.searchDrivers')}
                className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-12 pr-4 text-base text-primary outline-none focus:border-primary"
              />
            </div>
          )}
          {shown.length === 0 ? (
            <p className="mt-6 text-center text-base text-muted">{t('agency.noDriverMatch')}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {shown.map((driver) => {
                const truck = truckByDriver.get(String(driver._id));
                const trip = truck ? activeTripByTruck.get(String(truck._id)) : null;
                return (
                  <li key={driver._id}>
                    <DriverItem driver={driver} truck={truck} trip={trip} onRemove={() => setRemoveTarget(driver)} />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <StickyActionBar keepTabs primary={{ label: t('agency.addDriver'), onClick: () => setAdding(true) }} />

      <AddDriverSheet open={adding} onClose={() => setAdding(false)} onAdded={added} />

      <BottomSheet
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title={t('agency.removeDriverTitle', { name: removeTarget?.name || '' })}
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setRemoveTarget(null)}
              className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary"
            >
              {t('agency.keepDriver')}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={removing}
              className="min-h-[48px] rounded-xl border-2 border-danger px-5 text-base font-semibold text-danger transition hover:bg-secondary disabled:opacity-50"
            >
              {t('agency.removeDriverConfirm')}
            </button>
          </div>
        }
      >
        <p className="text-base text-primary">{t('agency.removeDriverBody')}</p>
      </BottomSheet>
    </div>
  );
}

function DriverItem({ driver, truck, trip, onRemove }) {
  const { t } = useTranslation('common');
  const account = accountState(driver);
  const profile = driver.driverProfile || {};
  const online = account === 'approved' && profile.isAvailable;

  return (
    <article className={`rounded-2xl ${trip ? 'ring-2 ring-accent' : ''}`}>
      <PersonCard
        name={driver.name}
        subtitle={account === 'approved' ? t(online ? 'agency.online' : 'agency.offline') : t(`agency.account_${account}`)}
        photoUrl={driver.profileImage || undefined}
        phone={driver.phone}
      >
        <div className="mt-2 space-y-1 text-sm text-primary">
          {account !== 'approved' && (
            <p className="flex items-start gap-2">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t(`agency.accountHelp_${account}`)}
            </p>
          )}
          <p className="flex items-start gap-2">
            <Truck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            {truck ? truck.registrationNumber : t('agency.noTruckYet')}
          </p>
          {trip && (
            <p className="flex items-start gap-2 font-medium">
              <Route className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {t('agency.onTripTo', { from: trip.pickup?.city || '—', to: trip.drop?.city || '—' })}
            </p>
          )}
          {profile.rating > 0 && (
            <p className="flex items-center gap-2 text-muted">
              <Star className="h-4 w-4 shrink-0" aria-hidden="true" />
              {t('agency.rating', { rating: Number(profile.rating).toFixed(1), count: profile.reviewsCount || 0 })}
            </p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
        {trip && (
          <Link
            to={`/agency/fleet/map?truck=${truck._id}`}
            className="inline-flex min-h-[44px] items-center rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
          >
            {t('agency.seeOnMap')}
          </Link>
        )}
        {!truck && account === 'approved' && (
          <Link
            to="/agency/fleet"
            className="inline-flex min-h-[44px] items-center rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
          >
            {t('agency.giveTruck')}
          </Link>
        )}
        <button
          type="button"
          onClick={onRemove}
          disabled={Boolean(trip)}
          title={trip ? t('agency.cannotRemoveDriverOnTrip') : undefined}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-danger transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t('agency.remove')}
        </button>
        </div>
        {trip && <p className="mt-1 text-sm text-muted">{t('agency.cannotRemoveDriverOnTrip')}</p>}
      </PersonCard>
    </article>
  );
}

/**
 * Look a driver up by the phone number they registered with, check it is the
 * right person, then link them. Drivers make their own accounts; the agency
 * can't create or edit one here.
 */
function AddDriverSheet({ open, onClose, onAdded }) {
  const { t } = useTranslation('common');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null); // { driver, alreadyLinkedToUs, alreadyLinkedElsewhere }

  const reset = () => {
    setPhone('');
    setError('');
    setPreview(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const find = async (e) => {
    e?.preventDefault();
    setError('');
    if (!PHONE.test(phone)) {
      setError(t('agency.phoneInvalid'));
      return;
    }
    setBusy(true);
    try {
      const { data } = await lookupDriverByPhone(phone);
      setPreview(data);
    } catch (err) {
      setError(err?.response?.status === 404 ? t('agency.driverNotFound') : err?.response?.data?.message || t('agency.lookupFailed'));
    } finally {
      setBusy(false);
    }
  };

  const link = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await addAgencyDriver(phone);
      reset();
      onAdded(data.driver);
    } catch (err) {
      setError(err?.response?.data?.message || t('agency.addDriverFailed'));
    } finally {
      setBusy(false);
    }
  };

  const canLink = preview && !preview.alreadyLinkedToUs && !preview.alreadyLinkedElsewhere;
  const action = !preview
    ? { label: busy ? t('agency.finding') : t('agency.findDriver'), type: 'submit', form: 'add-driver-form' }
    : canLink
    ? { label: busy ? t('agency.adding') : t('agency.addToFleet'), onClick: link }
    : null;

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={t('agency.addDriverTitle')}
      footer={
        action && (
          <button
            type={action.type || 'button'}
            form={action.form}
            onClick={action.onClick}
            disabled={busy}
            className="min-h-[48px] w-full rounded-xl bg-accent px-5 text-base font-semibold text-navy transition hover:brightness-95 disabled:opacity-60"
          >
            {action.label}
          </button>
        )
      }
    >
      <p className="text-base text-muted">{t('agency.addDriverHelp')}</p>

      {!preview ? (
        <form id="add-driver-form" onSubmit={find} noValidate className="mt-4">
          <Field
            id="driver-phone"
            label={t('agency.driverPhone')}
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            value={phone}
            error={error}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
          />
        </form>
      ) : (
        <div className="mt-4 space-y-3">
          <PersonCard
            name={preview.driver.name}
            subtitle={t(`agency.account_${accountState(preview.driver)}`)}
            photoUrl={preview.driver.profileImage || undefined}
          >
            <p className="text-sm text-muted">{preview.driver.phone}</p>
          </PersonCard>
          {preview.alreadyLinkedElsewhere && <p className="text-base text-danger">{t('agency.driverElsewhere')}</p>}
          {preview.alreadyLinkedToUs && <p className="text-base text-primary">{t('agency.driverAlreadyOurs')}</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
          <button
            type="button"
            onClick={() => setPreview(null)}
            className="min-h-[44px] rounded-xl px-2 text-base font-semibold text-primary underline underline-offset-4"
          >
            {t('agency.changeNumber')}
          </button>
        </div>
      )}
    </BottomSheet>
  );
}
