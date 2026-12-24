import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import TrackingMap from '../components/common/TrackingMap';
import ShipmentChatWidget from '../components/chat/ShipmentChatWidget';
import TripCodesCard from '../components/trip/TripCodesCard';
import StatusTimeline from '../components/ui/StatusTimeline';
import PersonCard from '../components/ui/PersonCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import BottomSheet from '../components/ui/BottomSheet';
import Skeleton, { SkeletonText } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { getOrderTracking, cancelOrder } from '../services/orderService';
import useOrderPayment from '../hooks/useOrderPayment';
import { formatLocationFreshness } from '../utils/locationFreshness';
import { flash } from '../utils/flash';
import useBookingUpdates from '../hooks/useBookingUpdates';

const POLL_MS = 15000;

// Order-side status names (written by the server) that can still be cancelled.
const CANCELLABLE = ['Draft', 'Submitted', 'Admin Review', 'Approved', 'Driver Assigned', 'Driver Accepted'];
const AFTER_ASSIGN = ['assigned', 'accepted', 'picked_up', 'in_transit', 'delivered'];
const AFTER_PICKUP = ['picked_up', 'in_transit', 'delivered'];

const HEADLINE = {
  requested: 'track.headRequested',
  assigned: 'track.headAssigned',
  accepted: 'track.headAccepted',
  picked_up: 'track.headPickedUp',
  in_transit: 'track.headInTransit',
  delivered: 'track.headDelivered',
  cancelled: 'track.headCancelled',
};

const timeOf = (timeline, names, lng) => {
  const hit = [...(timeline || [])].reverse().find((e) => names.includes(e.status) && e.createdAt);
  return hit ? new Date(hit.createdAt).toLocaleString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';
};

/** "Where is my truck": map, status, PIN, driver and payment on one screen. */
export default function BuyerOrderTracking() {
  const { t, i18n } = useTranslation('common');
  const { orderId } = useParams();

  const [data, setData] = useState(null); // { order, tracking }
  const [status, setStatus] = useState('loading'); // loading | ready | error | notfound
  const [chatOpen, setChatOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const timer = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await getOrderTracking(orderId);
      setData({ order: res.order, tracking: res.tracking });
      setStatus('ready');
    } catch (err) {
      // Keep showing what we had if a background refresh fails.
      setStatus((s) => (s === 'ready' ? s : err.response?.status === 404 ? 'notfound' : 'error'));
    }
  }, [orderId]);

  // The status (and the delivery code, once there is one) appear as soon as
  // the server announces a change; polling below stays as the backup.
  useBookingUpdates(orderId, load);

  // Poll while the page is visible; stop while it's hidden.
  useEffect(() => {
    const start = () => {
      clearInterval(timer.current);
      timer.current = setInterval(load, POLL_MS);
    };
    const onVisibility = () => {
      if (document.hidden) clearInterval(timer.current);
      else {
        load();
        start();
      }
    };
    load();
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [load]);

  const { pay, paying } = useOrderPayment(orderId, { onSuccess: load });

  const order = data?.order;
  const tracking = data?.tracking;
  const trip = tracking?.shipment;
  const tripStatus = trip?.status;
  const orderStatus = order?.tracking?.currentStatus;
  const cancelled = tripStatus === 'cancelled' || orderStatus === 'Cancelled';
  const amount = Number(order?.pricing?.totalAmount) || 0;
  const paid = order?.payment?.status === 'paid';
  const canCancel = !cancelled && CANCELLABLE.includes(orderStatus);
  const canPay = !cancelled && !paid && amount > 0;

  const headline = cancelled
    ? t('track.headCancelled')
    : trip?.needsAdmin && tripStatus === 'requested'
    ? t('track.headNoDriver')
    : t(HEADLINE[tripStatus] || 'track.headWaiting');

  const doneAt = (list) => !cancelled && list.includes(tripStatus);
  const timeline = order?.tracking?.timeline;
  const steps = [
    { key: 'booked', label: t('track.booked'), done: true, time: timeOf(timeline, ['Submitted'], i18n.language) || '' },
    { key: 'assigned', label: t('track.driverAssigned'), done: doneAt(AFTER_ASSIGN), time: timeOf(timeline, ['Driver Assigned', 'Driver Accepted'], i18n.language) },
    { key: 'picked', label: t('track.pickedUp'), done: doneAt(AFTER_PICKUP), time: timeOf(timeline, ['Picked Up'], i18n.language) },
    { key: 'delivered', label: t('track.delivered'), done: doneAt(['delivered']), time: timeOf(timeline, ['Delivered'], i18n.language) },
  ];
  const firstOpen = steps.findIndex((s) => !s.done);
  const timelineSteps = steps.map((s, i) => ({
    key: s.key,
    label: s.label,
    time: s.done ? s.time : '',
    state: s.done ? 'done' : i === firstOpen && !cancelled ? 'current' : 'upcoming',
  }));

  const freshness = tracking?.vehicle ? formatLocationFreshness(tracking.vehicle) : null;
  const vehicleLine = tracking?.vehicle
    ? [tracking.vehicle.type && t(`vehicleTypes.${tracking.vehicle.type}`, { defaultValue: tracking.vehicle.type.replace(/_/g, ' ') }), tracking.vehicle.registrationNumber]
        .filter(Boolean)
        .join(' · ')
    : '';

  const doCancel = async () => {
    setCancelling(true);
    try {
      await cancelOrder(orderId);
      flash.success(t('track.cancelled'));
      setConfirmCancel(false);
      await load();
    } catch (err) {
      flash.error(err.response?.data?.message || t('track.cancelFailed'));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <DashboardLayout title={t('track.title')} subtitle={order ? t('trips.orderNo', { id: order._id.slice(-6).toUpperCase() }) : ''} showMobileTitle={false}>
      <div className="mx-auto max-w-3xl">
        <Link
          to="/buyer/orders"
          className="mb-3 hidden min-h-[44px] items-center gap-2 text-sm font-medium text-primary hover:underline sm:inline-flex"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('track.backToTrips')}
        </Link>

        {status === 'loading' && (
          <div role="status" className="space-y-4">
            <span className="sr-only">{t('ui.loading')}</span>
            <Skeleton className="h-[40dvh] w-full rounded-3xl" />
            <Skeleton className="h-7 w-2/3" />
            <SkeletonText lines={3} />
          </div>
        )}

        {status === 'error' && <ErrorState title={t('track.loadError')} onRetry={load} />}
        {status === 'notfound' && <ErrorState title={t('track.notFound')} body=" " />}

        {status === 'ready' && order && (
          <div className="space-y-5">
            <TrackingMap
              tracking={tracking}
              className="overflow-hidden rounded-3xl border border-primary/10"
              emptyMessage={t('track.noLocation')}
            />

            <header>
              <h1 className="font-display text-2xl font-bold text-primary" aria-live="polite">
                {headline}
              </h1>
              {freshness && <p className="mt-1 text-sm text-muted">{freshness.text}</p>}
              {trip?.needsAdmin && tripStatus === 'requested' && <p className="mt-1 text-sm text-muted">{t('trip.noDriverYet')}</p>}
              {!trip?.needsAdmin && tripStatus === 'requested' && <p className="mt-1 text-sm text-muted">{t('trip.lookingForDriver')}</p>}
            </header>

            {!cancelled && <TripCodesCard shipmentId={trip?.id} status={tripStatus} />}

            <section className="rounded-3xl border border-primary/10 bg-background p-4">
              <StatusTimeline steps={timelineSteps} label={t('track.title')} />
            </section>

            {tracking?.driver?.name && (
              <PersonCard
                name={tracking.driver.name}
                subtitle={vehicleLine}
                phone={tracking.driver.phone}
                onChat={trip?.id && !cancelled ? () => setChatOpen(true) : undefined}
              />
            )}

            <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-secondary p-4">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-primary">
                  {paid ? t('track.paid', { amount: amount.toLocaleString('en-IN') }) : t('track.toPay', { amount: amount.toLocaleString('en-IN') })}
                </p>
                <p className="truncate text-sm text-muted">
                  {t('book.routeSummary', {
                    from: order.pickup?.city || (order.pickup?.address || '').split(',')[0],
                    to: order.delivery?.city || (order.delivery?.address || '').split(',')[0],
                  })}
                </p>
              </div>
              {canCancel && (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="min-h-[44px] rounded-xl px-3 text-sm font-semibold text-danger hover:bg-danger/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-danger"
                >
                  {t('track.cancel')}
                </button>
              )}
            </section>

            {canPay && <StickyActionBar primary={{ label: t('track.payNow'), onClick: pay, loading: paying }} />}
          </div>
        )}
      </div>

      <BottomSheet
        open={confirmCancel}
        onClose={() => !cancelling && setConfirmCancel(false)}
        title={t('track.cancelConfirm')}
        footer={
          <div className="flex gap-2 pb-3">
            <button
              type="button"
              onClick={() => setConfirmCancel(false)}
              disabled={cancelling}
              className="min-h-[48px] flex-1 rounded-xl border border-primary/20 text-base font-semibold text-primary hover:bg-secondary"
            >
              {t('ui.back')}
            </button>
            <button
              type="button"
              onClick={doCancel}
              disabled={cancelling}
              aria-busy={cancelling || undefined}
              className="min-h-[48px] flex-1 rounded-xl border-2 border-danger text-base font-semibold text-danger hover:bg-danger/10 disabled:opacity-60"
            >
              {t('track.cancel')}
            </button>
          </div>
        }
      >
        <p className="text-sm text-muted">{t('book.routeSummary', { from: order?.pickup?.city || '', to: order?.delivery?.city || '' })}</p>
      </BottomSheet>

      {trip?.id && !cancelled && (
        <ShipmentChatWidget shipmentId={trip.id} open={chatOpen} onOpenChange={setChatOpen} hideLauncher />
      )}
    </DashboardLayout>
  );
}
