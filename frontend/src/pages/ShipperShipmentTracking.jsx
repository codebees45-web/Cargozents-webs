import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, FileText, Video } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import TrackingMap from '../components/common/TrackingMap';
import ReviewModal from '../components/common/ReviewModal';
import WebRTCCallModal from '../components/common/WebRTCCallModal';
import ShipmentChatWidget from '../components/chat/ShipmentChatWidget';
import TripCodesCard from '../components/trip/TripCodesCard';
import StatusTimeline from '../components/ui/StatusTimeline';
import PersonCard from '../components/ui/PersonCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import Skeleton, { SkeletonText } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';
import { getShipmentTracking } from '../services/shipmentService';
import { reviewShipmentDriver } from '../services/reviewService';
import useLiveTracking from '../hooks/useLiveTracking';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { formatLocationFreshness } from '../utils/locationFreshness';
import { flash } from '../utils/flash';

// Live position arrives over the socket; polling only picks up status changes.
const POLL_MS = 30000;

const HEADLINE = {
  requested: 'track.headRequested',
  assigned: 'track.headAssigned',
  accepted: 'track.headAccepted',
  picked_up: 'track.headPickedUp',
  in_transit: 'track.headInTransit',
  delivered: 'track.headDelivered',
  cancelled: 'track.headCancelled',
};
const AFTER_ASSIGN = ['assigned', 'accepted', 'picked_up', 'in_transit', 'delivered'];
const AFTER_PICKUP = ['picked_up', 'in_transit', 'delivered'];

const timeOf = (history, names, lng) => {
  const hit = [...(history || [])].reverse().find((e) => names.includes(e.status) && e.timestamp);
  return hit
    ? new Date(hit.timestamp).toLocaleString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '';
};

/** "Where is my truck" for a shipment the shipper posted. */
export default function ShipperShipmentTracking() {
  const { t, i18n } = useTranslation('common');
  const { shipmentId } = useParams();

  const [tracking, setTracking] = useState(null);
  const [details, setDetails] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error | notfound
  const [chatOpen, setChatOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const lastStatus = useRef(null);

  const loadDetails = useCallback(async () => {
    try {
      const { data } = await api.get(`/shipments/${shipmentId}`);
      setDetails(data.shipment);
    } catch {
      // Details are extras (price, review); tracking below decides the screen state.
    }
  }, [shipmentId]);

  const load = useCallback(async () => {
    try {
      const { data } = await getShipmentTracking(shipmentId);
      setTracking(data.tracking);
      setStatus('ready');
      // Price or review state can change when the trip moves on.
      if (lastStatus.current !== data.tracking.status) {
        lastStatus.current = data.tracking.status;
        loadDetails();
      }
    } catch (err) {
      setStatus((s) => (s === 'ready' ? s : err.response?.status === 404 || err.response?.status === 403 ? 'notfound' : 'error'));
    }
  }, [shipmentId, loadDetails]);

  useVisiblePolling(load, POLL_MS);

  useLiveTracking(tracking?.vehicle?.id, (payload) => {
    setTracking((prev) => {
      if (!prev?.vehicle) return prev;
      return {
        ...prev,
        vehicle: {
          ...prev.vehicle,
          ...(payload.stopped
            ? { isSharingLocation: false }
            : {
                currentLocation: { type: 'Point', coordinates: payload.coordinates },
                locationUpdatedAt: payload.locationUpdatedAt,
                isSharingLocation: true,
              }),
        },
      };
    });
  });

  // Close the call if the trip ends while it's open.
  useEffect(() => {
    if (tracking?.status === 'delivered' || tracking?.status === 'cancelled') setCallOpen(false);
  }, [tracking?.status]);

  const downloadInvoice = async () => {
    setDownloading(true);
    try {
      const res = await api.get(`/shipments/${shipmentId}/invoice`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `invoice-${shipmentId.slice(-8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      flash.error(t('shipper.invoiceFailed'));
    } finally {
      setDownloading(false);
    }
  };

  const tripStatus = tracking?.status;
  const cancelled = tripStatus === 'cancelled';
  const delivered = tripStatus === 'delivered';
  const headline = cancelled
    ? t('track.headCancelled')
    : tripStatus === 'requested' && tracking?.needsAdmin
    ? t('track.headNoDriver')
    : t(HEADLINE[tripStatus] || 'track.headWaiting');
  const subline =
    tripStatus === 'requested' ? (tracking?.needsAdmin ? t('trip.noDriverYet') : t('trip.lookingForDriver')) : '';

  const history = tracking?.trackingHistory;
  const doneAt = (list) => !cancelled && list.includes(tripStatus);
  const steps = [
    { key: 'booked', label: t('track.booked'), done: true, time: timeOf(history, ['requested'], i18n.language) },
    { key: 'assigned', label: t('track.driverAssigned'), done: doneAt(AFTER_ASSIGN), time: timeOf(history, ['assigned', 'accepted'], i18n.language) },
    { key: 'picked', label: t('track.pickedUp'), done: doneAt(AFTER_PICKUP), time: timeOf(history, ['picked_up'], i18n.language) },
    { key: 'delivered', label: t('track.delivered'), done: doneAt(['delivered']), time: timeOf(history, ['delivered'], i18n.language) },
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
    ? [
        tracking.vehicle.type && t(`vehicleTypes.${tracking.vehicle.type}`, { defaultValue: tracking.vehicle.type.replace(/_/g, ' ') }),
        tracking.vehicle.registrationNumber,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  const price = details?.finalPrice || details?.estimatedPrice;
  const canChat = Boolean(tracking?.driver) && !delivered && !cancelled;
  const canRate = delivered && details && !details.hasReview && Boolean(tracking?.driver);

  return (
    <DashboardLayout title={t('track.title')} showMobileTitle={false}>
      <div className="mx-auto max-w-2xl">
        <Link
          to="/shipper/shipments"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          {t('shipper.backToShipments')}
        </Link>

        {status === 'loading' ? (
          <div role="status" aria-live="polite" className="mt-4 space-y-4">
            <span className="sr-only">{t('ui.loading')}</span>
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-56 w-full rounded-2xl" />
            <SkeletonText lines={3} />
          </div>
        ) : status === 'notfound' ? (
          <ErrorState title={t('track.notFound')} body={t('shipper.notFoundBody')} />
        ) : status === 'error' ? (
          <ErrorState body={t('track.loadError')} onRetry={load} />
        ) : (
          <div className="mt-2 space-y-5">
            <header>
              <h1 className="font-display text-2xl font-bold text-primary">{headline}</h1>
              <p className="mt-1 text-base text-primary">
                {tracking.pickup?.city || '—'} → {tracking.drop?.city || '—'}
              </p>
              {subline && <p className="mt-1 text-sm text-muted">{subline}</p>}
            </header>

            {!cancelled && (
              <div>
                <TrackingMap tracking={tracking} className="overflow-hidden rounded-2xl border border-primary/10" />
                <p className="mt-2 text-sm text-muted">
                  {freshness && tracking.vehicle?.locationUpdatedAt ? freshness.text : t('track.noLocation')}
                </p>
              </div>
            )}

            {!cancelled && <TripCodesCard shipmentId={shipmentId} status={tripStatus} />}

            {tracking.driver && (
              <PersonCard
                name={tracking.driver.name}
                subtitle={vehicleLine}
                phone={!delivered && !cancelled ? tracking.driver.phone : undefined}
                onChat={canChat ? () => setChatOpen(true) : undefined}
              >
                {canChat && (
                  <button
                    type="button"
                    onClick={() => setCallOpen(true)}
                    className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary underline"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                    {t('shipper.appCall')}
                  </button>
                )}
              </PersonCard>
            )}

            {(details || price) && (
              <dl className="grid grid-cols-2 gap-3 rounded-2xl border border-primary/10 bg-background p-4 text-sm">
                {details?.goodsType && (
                  <div>
                    <dt className="text-muted">{t('shipper.goods')}</dt>
                    <dd className="font-semibold text-primary">
                      {details.goodsType}
                      {details.weight ? ` · ${t('ui.kg', { kg: details.weight })}` : ''}
                    </dd>
                  </div>
                )}
                {price ? (
                  <div>
                    <dt className="text-muted">{details?.finalPrice ? t('shipper.price') : t('shipper.estimate')}</dt>
                    <dd className="font-display text-lg font-bold text-primary">₹{Number(price).toLocaleString('en-IN')}</dd>
                  </div>
                ) : null}
              </dl>
            )}

            <section aria-labelledby="timeline-heading" className="rounded-2xl border border-primary/10 bg-background p-4">
              <h2 id="timeline-heading" className="mb-3 font-display text-base font-semibold text-primary">
                {t('shipper.progress')}
              </h2>
              <StatusTimeline steps={timelineSteps} label={t('shipper.progress')} />
            </section>

            {delivered && (
              <button
                type="button"
                onClick={downloadInvoice}
                disabled={downloading}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <FileText className="h-5 w-5" aria-hidden="true" />
                {downloading ? t('ui.loading') : t('shipper.invoice')}
              </button>
            )}
          </div>
        )}
      </div>

      {status === 'ready' && canRate && (
        <StickyActionBar primary={{ label: t('shipper.rateDriver'), onClick: () => setReviewOpen(true) }} />
      )}

      {reviewOpen && (
        <ReviewModal
          title={t('shipper.rateTitle', { name: tracking?.driver?.name || '' })}
          subtitle={`${tracking?.pickup?.city || ''} → ${tracking?.drop?.city || ''}`}
          onSubmit={async (rating, comment) => {
            await reviewShipmentDriver(shipmentId, rating, comment);
            setDetails((d) => (d ? { ...d, hasReview: true } : d));
          }}
          onClose={() => setReviewOpen(false)}
        />
      )}

      {callOpen && tracking?.driver && (
        <WebRTCCallModal
          isOpen={callOpen}
          onClose={() => setCallOpen(false)}
          roomId={shipmentId}
          isInitiator
          callerName={tracking.driver.name}
        />
      )}

      {canChat && <ShipmentChatWidget shipmentId={shipmentId} open={chatOpen} onOpenChange={setChatOpen} hideLauncher />}
    </DashboardLayout>
  );
}
