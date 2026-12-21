import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import api from '../services/api';

/* ─── helpers ─────────────────────────────────────────────────────────── */
const fmt = (iso) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const Badge = ({ children, variant = 'default' }) => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const cls = {
    default: 'bg-secondary/40 text-primary/70',
    warning: 'bg-warning/15 text-warning',
    success: 'bg-success/15 text-success',
    info:    'bg-primary/10 text-primary',
  }[variant];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono-ls text-[10px] font-bold tracking-wide ${cls}`}>
      {children}
    </span>
  );
};

/* ─── main ─────────────────────────────────────────────────────────────── */
const BuyerPrebooking = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [orders, setOrders] = useState(null);
  const [checks, setChecks] = useState({});   // { orderId: { loading, matches } }
  const [error, setError] = useState('');

  /* Load all buyer orders, then do a pre-booking check for each freight one */
  useEffect(() => {
    api
      .get('/orders/my-orders')
      .then(({ data }) => {
        const all = data.orders || [];
        setOrders(all);

        // Only freight / shipment orders have a geo-pickup to check
        const freightOrders = all.filter(
          (o) => o.orderType === 'shipment' && o.pickup?.latitude && o.pickup?.longitude
        );

        freightOrders.forEach((o) => {
          setChecks((prev) => ({ ...prev, [o._id]: { loading: true, matches: [] } }));
          const params = new URLSearchParams({
            lng: o.pickup.longitude,
            lat: o.pickup.latitude,
          });
          api
            .get(`/shipments/prebooking-check?${params}`)
            .then(({ data: d }) => {
              setChecks((prev) => ({
                ...prev,
                [o._id]: { loading: false, matches: d.nearbyActiveTrips || [] },
              }));
            })
            .catch(() => {
              setChecks((prev) => ({ ...prev, [o._id]: { loading: false, matches: [] } }));
            });
        });
      })
      .catch((err) => {
        setOrders([]);
        setError(err?.response?.data?.message || 'Could not load your orders. Please try again.');
      });
  }, []);

  const freightOrders = orders?.filter((o) => o.orderType === 'shipment') || [];

  return (
    <DashboardLayout
      title={t('dashboard:auto.aiprebookingsta', "AI Pre-Booking Status")}
      subtitle={t('dashboard:auto.seewhichofyoura', "See which of your active shipments have pre-booking candidates — trucks finishing deliveries nearby that our AI may assign to your load next.")}
    >
      {/* Info Banner */}
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-primary/15 bg-primary/5 px-5 py-4">
        <span className="mt-0.5 text-xl"></span>
        <div>
          <p className="text-sm font-semibold text-primary">{t('dashboard:auto.whatisaiprebook', "What is AI Pre-Booking?")}</p>
          <p className="mt-0.5 text-xs text-[#5B7A70]">
            When a truck is finishing its current delivery near your pickup point, our AI can
            pre-assign it to your next shipment — before it goes idle. This often means a{' '}
            <span className="font-semibold text-success">30-50% faster pickup</span> and potential
            backhaul discount. The admin reviews and confirms every pre-booking.
          </p>
        </div>
      </div>

      {/* Content */}
      {orders === null && !error ? (
        <TruckLoader fullScreen={false} />
      ) : error ? (
        <p className="text-sm text-danger">{error}</p>
      ) : freightOrders.length === 0 ? (
        <EmptyState
          title={t('dashboard:auto.nofreightorders', "No freight orders yet")}
          body={t('dashboard:auto.prebookingappli', "Pre-booking applies to your freight / Book-a-Shipment orders. Once you place one, you'll see real-time pre-booking availability here.")}
          actionLabel="Book a Shipment"
          onAction={() => (window.location.href = '/buyer/book-shipment')}
        />
      ) : (
        <div className="space-y-4">
          {freightOrders.map((o) => {
            const check = checks[o._id] || { loading: false, matches: [] };
            const trackStatus = o.tracking?.currentStatus || 'Submitted';
            const isActive = !['Delivered', 'Completed', 'Cancelled'].includes(trackStatus);

            return (
              <div
                key={o._id}
                className={`rounded-xl border p-5 transition ${
                  check.matches?.length > 0
                    ? 'border-warning/30 bg-warning/5'
                    : 'border-primary/10 bg-secondary/10'
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-primary">
                        {o.goods?.name || 'Freight Shipment'}
                      </p>
                      <Badge variant={isActive ? 'info' : 'success'}>
                        {trackStatus.toUpperCase()}
                      </Badge>
                      {check.matches?.length > 0 && (
                        <Badge variant="warning">{t('dashboard:auto.prebookavailabl', "PRE-BOOK AVAILABLE")}</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5B7A70]">
                      #{o._id.slice(-6).toUpperCase()} · {fmt(o.createdAt)}
                      {' · '}₹{o.pricing?.totalAmount?.toLocaleString('en-IN') || '—'}
                    </p>
                    {o.pickup?.address && (
                      <p className="mt-0.5 text-[11px] text-[#5B7A70]">
                        📍 {o.pickup.address}
                      </p>
                    )}
                  </div>
                </div>

                {/* Pre-booking check result */}
                <div className="mt-4">
                  {check.loading ? (
                    <div className="flex items-center gap-2">
                      <span className="animate-pulse text-sm"></span>
                      <p className="text-xs text-[#5B7A70]">Checking for pre-booking candidates…</p>
                    </div>
                  ) : check.matches?.length > 0 ? (
                    <div>
                      <p className="mb-2 font-mono-ls text-[10px] tracking-wider text-warning">
                        {check.matches.length} TRUCK{check.matches.length > 1 ? 'S' : ''} FINISHING NEARBY — PRE-BOOKING CANDIDATES
                      </p>
                      <div className="space-y-2">
                        {check.matches.map((m, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg border border-warning/20 bg-background px-4 py-3"
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="warning">{t('dashboard:auto.intransit', "IN TRANSIT")}</Badge>
                              <Badge variant="success">{m.vehicleType?.replace(/_/g, ' ')}</Badge>
                            </div>
                            <p className="mt-1 text-xs text-[#5B7A70]">
                              Finishing in{' '}
                              <span className="font-semibold text-primary">{m.dropCity}</span>
                              {' · '}{m.distanceFromDropToPickupKm} km from your pickup
                              {' · '}ETA ~{m.etaMinutes} min after current delivery
                            </p>
                          </div>
                        ))}
                      </div>
                      <p className="mt-3 text-[11px] text-[#5B7A70]">
                         Our admin will confirm the best pre-booking match for your shipment shortly.
                        Pre-booked trucks typically arrive{' '}
                        <span className="font-semibold text-success">30-50% faster</span>.
                      </p>
                    </div>
                  ) : isActive ? (
                    <p className="text-xs text-[#5B7A70]">
                      No active trucks finishing near your pickup right now. The admin is monitoring — we'll pre-assign the moment one becomes available.
                    </p>
                  ) : (
                    <p className="text-xs text-[#5B7A70]">
                      This shipment is {trackStatus.toLowerCase()} — pre-booking is no longer applicable.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
};

export default BuyerPrebooking;
