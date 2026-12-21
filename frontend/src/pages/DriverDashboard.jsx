import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import LoadCard from '../components/common/LoadCard';
import StarRating from '../components/common/StarRating';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';

const StatField = ({ label, value }) => (
  <div className="rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
    <p className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{label}</p>
    <p className="mt-1 font-display text-2xl font-bold text-primary">{value}</p>
  </div>
);

const DriverDashboard = () => {
  const { user, updateUser } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);
  const [assignedLoads, setAssignedLoads] = useState(null);
  const [isAvailable, setIsAvailable] = useState(user?.driverProfile?.isAvailable ?? false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/shipments/assigned-to-me')
      .then((res) => !cancelled && setAssignedLoads(res.data.shipments || []))
      .catch(() => !cancelled && setAssignedLoads([]));
    api
      .get('/auth/me')
      .then((res) => {
        if (!cancelled && res.data?.user) {
          setIsAvailable(res.data.user?.driverProfile?.isAvailable ?? false);
          updateUser({ ...user, ...res.data.user });
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateShipmentInList = (updated) => {
    setAssignedLoads((prev) => prev.map((s) => (s._id === updated._id ? updated : s)));
  };

  const pendingResponse = assignedLoads?.filter((s) => s.status === 'assigned').length ?? 0;
  const activeLoads = assignedLoads?.filter((s) => ['accepted', 'picked_up', 'in_transit'].includes(s.status)).length ?? 0;
  const deliveredLoads = assignedLoads?.filter((s) => s.status === 'delivered').length ?? 0;

  const toggleAvailability = async () => {
    if (toggling) return;
    const next = !isAvailable;
    setAvailabilityError('');
    setToggling(true);
    setIsAvailable(next);
    try {
      const { data } = await api.patch('/drivers/availability', { isAvailable: next });
      const saved = typeof data?.isAvailable === 'boolean' ? data.isAvailable : next;
      setIsAvailable(saved);
      updateUser({
        ...user,
        driverProfile: { ...(user?.driverProfile || {}), isAvailable: saved },
      });
    } catch (err) {
      setIsAvailable(!next); // revert on failure
      setAvailabilityError(err.response?.data?.message || 'Could not update availability. Please try again.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <DashboardLayout 
      title={t('dashboard:driver.welcome', { name: user?.name?.split(' ')[0] || '', defaultValue: `Welcome back, ${user?.name?.split(' ')[0] || ''}` })} 
      subtitle={t('dashboard:driver.subtitle', 'Manage your loads and earnings.')}
    >
      <div className="mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
        <div>
          <p className="font-mono-ls text-[11px] text-[#5B7A70]">{t('dashboard:driver.availability', 'AVAILABILITY')}</p>
          <p className="mt-1 text-sm text-primary">
            {isAvailable 
              ? t('dashboard:driver.visible', 'You’re visible for new loads') 
              : t('dashboard:driver.notVisible', 'You’re not accepting loads right now')}
          </p>
          {availabilityError && (
            <p className="mt-1 text-xs text-danger">{availabilityError}</p>
          )}
        </div>
        <button
          onClick={toggleAvailability}
          disabled={toggling}
          className={`w-full sm:w-auto min-h-[44px] sm:min-h-0 rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${
            isAvailable ? 'bg-success text-dark' : 'border border-primary/20 text-primary'
          }`}
        >
          {isAvailable ? t('dashboard:driver.available', 'Available') : t('dashboard:driver.goAvailable', 'Go available')}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        <StatField label={t('dashboard:driver.awaitingResponse', 'AWAITING RESPONSE')} value={assignedLoads === null ? '—' : pendingResponse} />
        <StatField label={t('dashboard:driver.activeLoads', 'ACTIVE LOADS')} value={assignedLoads === null ? '—' : activeLoads} />
        <StatField label={t('dashboard:driver.delivered', 'DELIVERED')} value={assignedLoads === null ? '—' : deliveredLoads} />
        <div className="rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
          <p className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{t('dashboard:driver.yourRating', 'YOUR RATING')}</p>
          <div className="mt-2">
            <StarRating value={user?.driverProfile?.rating || 0} size="text-base" showValue />
          </div>
          <p className="mt-1 font-mono-ls text-[10px] text-[#5B7A70]">
            {user?.driverProfile?.reviewsCount || 0} {t('dashboard:driver.reviewsCount', { count: user?.driverProfile?.reviewsCount || 0, defaultValue: `review${user?.driverProfile?.reviewsCount === 1 ? '' : 's'}` })}
          </p>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:driver.assignedLoads', 'Assigned loads')}</h2>
        <div className="mt-4">
          {assignedLoads === null ? (
            <TruckLoader fullScreen={false} />
          ) : assignedLoads.length === 0 ? (
            <EmptyState
              title={t('dashboard:driver.noLoadsTitle', 'No loads assigned yet')}
              body={t('dashboard:driver.noLoadsBody', 'Go available and the admin will match you with a nearby shipment — especially useful for your return leg.')}
            />
          ) : (
            <div className="space-y-4">
              {assignedLoads.map((s) => (
                <LoadCard key={s._id} shipment={s} onUpdated={updateShipmentInList} />
              ))}
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
};

export default DriverDashboard;