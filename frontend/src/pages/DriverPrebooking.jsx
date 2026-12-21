import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import api from '../services/api';

const Badge = ({ children, variant = 'default' }) => {
  const cls = {
    default: 'bg-secondary/40 text-primary/70',
    warning: 'bg-warning/15 text-warning',
    success: 'bg-success/15 text-success',
    info: 'bg-primary/10 text-primary',
    danger: 'bg-danger/15 text-danger',
  }[variant];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono-ls text-[10px] font-bold tracking-wide ${cls}`}>
      {children}
    </span>
  );
};

/**
 * DriverPrebooking
 *
 * Shows the driver their upcoming pre-booked load — i.e., a shipment
 * that has been assigned to them while they are still in transit on their
 * current delivery. The driver can see the pickup city/route of the
 * waiting load so they can plan their route accordingly.
 *
 * Also shows a one-click "Mark me as On Empty Return" section — when the
 * driver flips this, the backhaul matcher immediately makes their truck
 * available for pre-booking by admin.
 */
const DriverPrebooking = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
    const [assignedLoads, setAssignedLoads] = useState(null);
  const [isOnEmptyReturn, setIsOnEmptyReturn] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [toggleMsg, setToggleMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/shipments/assigned-to-me')
      .then(({ data }) => {
        setAssignedLoads(data.shipments || []);
      })
      .catch(() => {
        setAssignedLoads([]);
        setError('Could not load your assigned loads.');
      });

    // Fetch the vehicle linked to this driver to read isOnEmptyReturn
    api
      .get('/drivers/my-vehicle')
      .then(({ data }) => setIsOnEmptyReturn(data.vehicle?.isOnEmptyReturn || false))
      .catch(() => {}); // non-critical
  }, []);

  const toggleEmptyReturn = async () => {
    setToggling(true);
    setToggleMsg('');
    try {
      const next = !isOnEmptyReturn;
      await api.patch('/drivers/empty-return', { isOnEmptyReturn: next });
      setIsOnEmptyReturn(next);
      setToggleMsg(
        next
          ? '✅ You\'re now visible for pre-booking on your return leg!'
          : '✅ Empty-return flag cleared.'
      );
    } catch (err) {
      setToggleMsg(
        `⚠️ ${err.response?.data?.message || 'Could not update — please try again.'}`
      );
    } finally {
      setToggling(false);
    }
  };

  // Pre-booked = assigned to this driver but they're still on a current trip
  const preBooked = assignedLoads?.filter((s) => s.status === 'assigned' && s.isPrebooking) || [];
  // Active loads right now
  const activeLoads = assignedLoads?.filter((s) => ['accepted', 'picked_up', 'in_transit'].includes(s.status)) || [];

  return (
    <DashboardLayout
      title={t('dashboard:auto.prebookingretur', "Pre-Booking & Return Loads")}
      subtitle={t('dashboard:auto.loadsprebookedf', "Loads pre-booked for your return leg, and your current availability for backhaul matching.")}
    >
      {/* Empty-Return Toggle Card */}
      <div className={`mb-6 rounded-xl border p-5 transition ${
        isOnEmptyReturn
          ? 'border-success/30 bg-success/5'
          : 'border-primary/15 bg-secondary/10'
      }`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-2xl">{isOnEmptyReturn ? '🟢' : '⚪'}</span>
            <div>
              <p className="text-sm font-semibold text-primary">
                {isOnEmptyReturn ? 'You\'re On Empty Return' : 'Not On Empty Return'}
              </p>
              <p className="mt-0.5 text-xs text-[#5B7A70]">
                {isOnEmptyReturn
                  ? 'Great! The AI is actively scanning for loads to pre-book on your return leg. Admin may assign you a shipment near your drop point before you finish your current delivery.'
                  : 'Finishing a delivery soon? Enable this so our AI can pre-book a load for your return trip — saving you from running empty and earning more per day.'}
              </p>
            </div>
          </div>
          <button
            onClick={toggleEmptyReturn}
            disabled={toggling}
            className={`shrink-0 rounded-lg px-5 py-2.5 text-sm font-bold transition disabled:opacity-50 ${
              isOnEmptyReturn
                ? 'border border-success/30 bg-success/10 text-success hover:bg-success/20'
                : 'bg-accent text-primary hover:shadow-glow'
            }`}
          >
            {toggling ? 'Updating…' : isOnEmptyReturn ? 'Turn Off' : 'I\'m On Return — Find Me a Load'}
          </button>
        </div>
        {toggleMsg && (
          <p className="mt-3 text-xs text-[#5B7A70]">{toggleMsg}</p>
        )}
      </div>

      {/* How it works explainer */}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/10 bg-secondary/10 px-5 py-4">
        <span className="mt-0.5 text-lg"></span>
        <div>
          <p className="text-sm font-semibold text-primary">{t('dashboard:auto.howprebookingwo', "How Pre-Booking Works for Drivers")}</p>
          <ul className="mt-1.5 space-y-1 text-xs text-[#5B7A70]">
            <li>1. You finish a delivery and enable "On Empty Return" above.</li>
            <li>2. Our AI scans for shippers posting loads near your drop point.</li>
            <li>3. Admin pre-books you to a new load <span className="font-semibold text-warning">before you even finish your current trip</span>.</li>
            <li>4. The load shows up here — you accept/reject once you're free.</li>
            <li>5. No dead miles. More loads per day. Higher earnings. </li>
          </ul>
        </div>
      </div>

      {/* Pre-Booked Loads (upcoming, assigned while in transit) */}
      <section className="mb-8">
        <h2 className="mb-3 font-display text-base font-semibold text-primary">
          Pre-Booked for You{' '}
          {preBooked.length > 0 && (
            <span className="ml-1 rounded-full bg-warning/15 px-2 py-0.5 font-mono-ls text-[11px] text-warning">
              {preBooked.length}
            </span>
          )}
        </h2>

        {assignedLoads === null && !error ? (
          <TruckLoader fullScreen={false} />
        ) : preBooked.length === 0 ? (
          <div className="rounded-xl border border-primary/10 bg-secondary/10 px-5 py-8 text-center">
            <p className="text-sm text-[#5B7A70]">{t('dashboard:auto.noprebookedload', "No pre-booked loads right now.")}</p>
            <p className="mt-1 text-xs text-[#5B7A70]">
              Enable "On Empty Return" above and admin will pre-book a load for your next trip.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {preBooked.map((s) => (
              <div
                key={s._id}
                className="rounded-xl border border-warning/25 bg-warning/5 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {s.pickup?.city} → {s.drop?.city}
                      </p>
                      <Badge variant="warning">{t('dashboard:auto.prebooked', "PRE-BOOKED")}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[#5B7A70]">
                      {s.goodsType} · {s.weight}kg · {s.vehicleRequired?.replace(/_/g, ' ')}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5B7A70]">
                      Scheduled pickup: {new Date(s.scheduledDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <div className="rounded-lg border border-warning/20 bg-warning/10 px-3 py-2 text-center">
                    <p className="font-mono-ls text-[10px] text-warning">{t('dashboard:auto.estimated', "ESTIMATED")}</p>
                    <p className="text-sm font-bold text-warning">
                      ₹{s.estimatedPrice?.toLocaleString('en-IN') || '—'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#5B7A70]">
                  ⏳ This load awaits your acceptance. You'll be prompted once your current delivery is complete.
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Current Active Loads */}
      {activeLoads.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 font-display text-base font-semibold text-primary"> Currently Active</h2>
          <div className="space-y-3">
            {activeLoads.map((s) => (
              <div key={s._id} className="rounded-xl border border-primary/10 bg-secondary/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-primary">
                      {s.pickup?.city} → {s.drop?.city}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5B7A70]">{s.goodsType} · {s.weight}kg</p>
                  </div>
                  <Badge variant="info">{s.status.replace(/_/g, ' ').toUpperCase()}</Badge>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}
    </DashboardLayout>
  );
};

export default DriverPrebooking;
