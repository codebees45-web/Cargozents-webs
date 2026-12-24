import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Power, Truck, ChevronRight, Star, Inbox, CircleAlert } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import WebRTCCallModal from '../components/common/WebRTCCallModal';
import TripRequestScreen from '../components/driver/TripRequestScreen';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useDriverJobs from '../hooks/useDriverJobs';
import useIncomingCalls from '../hooks/useIncomingCalls';
import { useAuth } from '../hooks/useAuth';
import api from '../services/api';
import { flash } from '../utils/flash';
import { goodsText } from '../utils/goods';

/** Driver home: go online, see the current trip, answer trip requests. */
export default function DriverDashboard() {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const navigate = useNavigate();
  const jobs = useDriverJobs();
  const { isAvailable, toggling, active, requests } = jobs;
  const [openId, setOpenId] = useState(null);
  const [toggleError, setToggleError] = useState('');
  const seen = useRef(new Set());
  const { incomingCall, clearCall } = useIncomingCalls(active ? [active._id] : []);
  // Approval can change after sign-in, so ask the server rather than trust the stored user.
  const [account, setAccount] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/auth/me')
      .then(({ data }) => {
        if (!cancelled && data?.user) setAccount({ approved: Boolean(data.user.isApproved), note: data.user.driverProfile?.reviewNote || '' });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // A new request opens full screen by itself once, like a ride app; after
  // that it stays in the list until the driver answers it.
  useEffect(() => {
    if (!requests || active || openId || !isAvailable) return;
    const fresh = requests.find((r) => !seen.current.has(r.id));
    requests.forEach((r) => seen.current.add(r.id));
    if (fresh) setOpenId(fresh.id);
  }, [requests, active, openId, isAvailable]);

  const open = requests?.find((r) => r.id === openId) || null;

  const accept = async (req) => {
    try {
      const shipment = await jobs.accept(req);
      setOpenId(null);
      navigate(`/driver/trip/${shipment._id}`);
    } catch (err) {
      if (err.response?.status === 409) {
        jobs.forget(req.id);
        setOpenId(null);
        flash.error(err.response?.data?.message || t('driver.takenByOther'));
        return;
      }
      throw err;
    }
  };

  const reject = async (req) => {
    try {
      await jobs.reject(req);
    } catch (err) {
      if (err.response?.status !== 409) throw err;
      jobs.forget(req.id); // already gone
    }
    setOpenId(null);
  };

  const toggle = async () => {
    setToggleError('');
    const r = await jobs.toggleAvailability();
    if (!r.ok) setToggleError(r.message || t('driver.toggleFailed'));
  };

  const rating = user?.driverProfile?.rating || 0;
  const reviews = user?.driverProfile?.reviewsCount || 0;

  return (
    <DashboardLayout title={t('tabs.home')} subtitle={user?.name || ''}>
      <div className="mx-auto max-w-2xl space-y-5">
        {account && !account.approved && (
          <section aria-labelledby="approval-heading" className="rounded-3xl border border-warning/60 bg-secondary p-4">
            <h2 id="approval-heading" className="flex items-start gap-2 font-display text-base font-bold text-primary">
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {account.note ? t('driver.changesAskedTitle') : t('driver.waitingApprovalTitle')}
            </h2>
            <p className="mt-1 text-sm text-primary">
              {account.note ? t('driver.changesAskedBody', { note: account.note }) : t('driver.waitingApprovalBody')}
            </p>
            <Link
              to="/driver/documents"
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-background focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              {account.note ? t('driver.fixDocuments') : t('driver.seeDocuments')}
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </section>
        )}

        <section
          className={`flex items-center gap-4 rounded-3xl border-2 p-4 ${isAvailable ? 'border-accent bg-secondary' : 'border-primary/10 bg-background'}`}
        >
          <span
            aria-hidden="true"
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${isAvailable ? 'bg-accent text-navy' : 'bg-secondary text-primary'}`}
          >
            <Power className="h-6 w-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold text-primary" aria-live="polite">
              {isAvailable ? t('driver.online') : t('driver.offline')}
            </p>
            <p className="text-sm text-muted">
              {active ? t('driver.busyHint') : isAvailable ? t('driver.onlineHint') : t('driver.offlineHint')}
            </p>
            {toggleError && (
              <p role="alert" className="mt-1 text-sm text-danger">
                {toggleError}
              </p>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isAvailable}
            onClick={toggle}
            disabled={toggling}
            className={`min-h-[48px] shrink-0 rounded-xl px-4 text-base font-bold transition disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isAvailable ? 'border-2 border-primary/20 text-primary hover:bg-background' : 'bg-accent text-navy hover:brightness-95'
            }`}
          >
            {isAvailable ? t('driver.goOffline') : t('driver.goOnline')}
          </button>
        </section>

        {active && (
          <Link
            to={`/driver/trip/${active._id}`}
            className="flex items-center gap-3 rounded-3xl bg-primary p-4 text-background transition hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Truck className="h-7 w-7 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{t('driver.activeTrip')}</span>
              <span className="block truncate font-display text-lg font-bold">
                {active.pickup?.city} → {active.drop?.city}
              </span>
            </span>
            <span className="text-sm font-semibold">{t('driver.openTrip')}</span>
            <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>
        )}

        <section aria-labelledby="requests-heading">
          <h2 id="requests-heading" className="font-display text-lg font-semibold text-primary">
            {t('driver.requests')}
          </h2>
          <div className="mt-3">
            {requests === null && !jobs.failed ? (
              <SkeletonList count={2} label={t('ui.loading')} />
            ) : jobs.failed && requests === null ? (
              <ErrorState onRetry={jobs.refresh} />
            ) : !isAvailable && !requests.some((r) => r.kind === 'assignment') ? (
              <EmptyState icon={Power} title={t('driver.offlineTitle')} body={t('driver.offlineHint')} />
            ) : requests.length === 0 ? (
              <EmptyState icon={Inbox} title={t('driver.noRequests')} body={t('driver.noRequestsBody')} />
            ) : (
              <ul className="space-y-3">
                {requests.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => setOpenId(r.id)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-primary/10 bg-background p-4 text-left transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-primary">
                          {r.shipment.pickup?.city} → {r.shipment.drop?.city}
                        </span>
                        <span className="mt-0.5 block truncate text-sm text-muted">
                          {[
                            `${goodsText(t, r.shipment)} · ${Number(r.shipment.weight || 0).toLocaleString('en-IN')} kg`,
                            typeof r.distanceToPickupKm === 'number' ? t('driver.toPickup', { km: r.distanceToPickupKm }) : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        {r.kind === 'assignment' && <StatusBadge status="assigned" label={t('driver.assignedByAdmin')} className="mt-2" />}
                      </span>
                      {typeof (r.shipment.finalPrice ?? r.shipment.estimatedPrice) === 'number' && (
                        <span className="shrink-0 font-display text-lg font-bold text-primary">
                          ₹{(r.shipment.finalPrice ?? r.shipment.estimatedPrice).toLocaleString('en-IN')}
                        </span>
                      )}
                      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="flex items-center gap-3 rounded-2xl border border-primary/10 p-4">
          <Star className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <p className="text-sm text-primary">
            <span className="font-semibold">{t('driver.rating')}: </span>
            {rating ? rating.toFixed(1) : '—'} · {t('driver.reviews', { count: reviews })}
          </p>
        </section>
      </div>

      {open && <TripRequestScreen request={open} onAccept={accept} onReject={reject} onClose={() => setOpenId(null)} />}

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
