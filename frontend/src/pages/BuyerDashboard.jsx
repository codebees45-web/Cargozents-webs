import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Truck, ShoppingBag, ChevronRight, ImageOff } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import ReviewModal from '../components/common/ReviewModal';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';
import { reviewOrderShipper } from '../services/reviewService';
import { useCart } from '../context/CartContext';

const POLL_MS = 15000;
const PRODUCT_ACTIVE = ['placed', 'confirmed_by_shipper', 'awaiting_shipment', 'shipment_requested', 'out_for_delivery'];
const FREIGHT_DONE = ['Delivered', 'Completed', 'Cancelled'];

const isFreight = (o) => o.orderType !== 'product';
const isActive = (o) =>
  isFreight(o) ? !FREIGHT_DONE.includes(o.tracking?.currentStatus || 'Submitted') : PRODUCT_ACTIVE.includes(o.status || 'placed');

const place = (p) => p?.city || (p?.address || '').split(',')[0];

const formatDate = (iso, lng) =>
  new Date(iso).toLocaleDateString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', year: 'numeric' });

const pill =
  'inline-flex min-h-[44px] items-center rounded-xl border border-primary/15 px-4 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

function FreightRow({ o, lng }) {
  const { t } = useTranslation('common');
  const status = o.tracking?.currentStatus || 'Submitted';
  return (
    <li>
      <Link
        to={isActive(o) ? `/buyer/orders/${o._id}/track` : `/buyer/orders/${o._id}`}
        className="flex items-center gap-3 rounded-2xl border border-primary/10 bg-background p-4 transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
          <Truck className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-primary">
            {t('book.routeSummary', { from: place(o.pickup), to: place(o.delivery) })}
          </span>
          <span className="mt-0.5 block truncate text-sm text-muted">
            {[o.vehicle?.name || o.vehicle?.type, formatDate(o.createdAt, lng)].filter(Boolean).join(' · ')}
          </span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            <span className="text-sm font-bold text-primary">₹{Number(o.pricing?.totalAmount || 0).toLocaleString('en-IN')}</span>
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  );
}

function ProductRow({ o, lng, onReview, onReorder }) {
  const { t } = useTranslation(['common', 'dashboard']);
  const status = o.status || 'placed';
  const delivered = status === 'delivered';
  const cancelled = status === 'cancelled';
  const thumb = o.items?.[0]?.product?.images?.[0];
  const extra = (o.items?.length || 1) - 1;
  return (
    <li className="rounded-2xl border border-primary/10 bg-background p-4">
      <div className="flex items-start gap-3">
        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-secondary">
          {thumb ? (
            <img src={thumb} alt="" className="h-full w-full object-cover" loading="lazy" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-muted">
              <ImageOff className="h-5 w-5" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-primary">
            {o.items?.[0]?.product?.name || t('dashboard:buyer.order', 'Order')}
            {extra > 0 && <span className="font-normal text-muted"> {t('dashboard:buyer.more', { count: extra, defaultValue: `+${extra} more` })}</span>}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            {t('trips.orderNo', { id: o._id.slice(-6).toUpperCase() })} · {formatDate(o.createdAt, lng)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={status} />
            <span className="text-sm font-bold text-primary">₹{Number(o.productTotal || 0).toLocaleString('en-IN')}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Link to={`/buyer/orders/${o._id}`} className={pill}>
          {t('trips.details')}
        </Link>
        {isActive(o) && (
          <Link to={`/buyer/orders/${o._id}/track`} className={pill}>
            {t('trips.track')}
          </Link>
        )}
        {delivered &&
          (o.hasReview ? (
            <span className="self-center text-sm font-semibold text-primary">{t('dashboard:buyer.rated', 'Rated')}</span>
          ) : (
            <button type="button" onClick={() => onReview(o)} className={pill}>
              {t('dashboard:buyer.rateShipper', 'Rate shipper')}
            </button>
          ))}
        {(delivered || cancelled) && (
          <button
            type="button"
            onClick={() => onReorder(o)}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-accent px-4 text-sm font-semibold text-navy transition hover:brightness-95"
          >
            {t('dashboard:buyer.reorder', 'Reorder')}
          </button>
        )}
      </div>
    </li>
  );
}

/** Trips: the customer's truck bookings, with shop orders one tap away. */
const BuyerDashboard = () => {
  const { t, i18n } = useTranslation(['common', 'dashboard']);
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'shop' ? 'shop' : 'trucks';
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reorderNote, setReorderNote] = useState('');
  const { cart, restoreOrder } = useCart();
  const navigate = useNavigate();
  const timer = useRef(null);
  const hasActive = useRef(false);

  const fetchOrders = useCallback(() => {
    api
      .get('/orders/my-orders')
      .then(({ data }) => {
        const list = data.orders || [];
        hasActive.current = list.some(isActive);
        setOrders(list);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  // Refresh while something is under way and the page is visible.
  useEffect(() => {
    fetchOrders();
    const start = () => {
      clearInterval(timer.current);
      timer.current = setInterval(() => hasActive.current && fetchOrders(), POLL_MS);
    };
    const onVisibility = () => {
      if (document.hidden) clearInterval(timer.current);
      else {
        fetchOrders();
        start();
      }
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [fetchOrders]);

  const retry = () => {
    setFailed(false);
    setOrders(null);
    fetchOrders();
  };

  const handleReorder = (order) => {
    if (cart.items.length > 0 && cart.shipperId !== (order.shipper?._id || order.shipper)) {
      if (!window.confirm(t('dashboard:buyer.replaceCartConfirm', 'This will replace the items currently in your cart. Continue?'))) return;
    }
    if (restoreOrder(order) === 'unavailable') {
      setReorderNote(t('dashboard:buyer.unavailableNote', 'None of the items from that order are available right now.'));
      return;
    }
    navigate('/buyer/checkout');
  };

  const list = (orders || []).filter((o) => (tab === 'shop' ? !isFreight(o) : isFreight(o)));
  const setTab = (next) => setParams(next === 'shop' ? { tab: 'shop' } : {}, { replace: true });

  return (
    <DashboardLayout title={t('trips.title')} subtitle={t('trips.subtitle')}>
      <div className="mx-auto max-w-3xl">
        <div role="tablist" aria-label={t('trips.title')} className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
          {[
            { key: 'trucks', label: t('trips.trucks'), icon: Truck },
            { key: 'shop', label: t('trips.shopOrders'), icon: ShoppingBag },
          ].map((x) => {
            const Icon = x.icon;
            const on = tab === x.key;
            return (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(x.key)}
                className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  on ? 'bg-background text-primary shadow-sm' : 'text-primary hover:bg-background/60'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {x.label}
              </button>
            );
          })}
        </div>

        {reorderNote && (
          <p role="status" className="mt-4 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm text-primary">
            {reorderNote}
          </p>
        )}

        <div role="tabpanel" className="mt-4">
          {orders === null && !failed ? (
            <SkeletonList count={3} label={t('trips.loading')} />
          ) : failed && orders === null ? (
            <ErrorState onRetry={retry} />
          ) : list.length === 0 ? (
            tab === 'shop' ? (
              <EmptyState
                icon={ShoppingBag}
                title={t('trips.emptyShopTitle')}
                body={t('trips.emptyShopBody')}
                actionLabel={t('trips.goShop')}
                onAction={() => navigate('/buyer/dashboard')}
              />
            ) : (
              <EmptyState
                icon={Truck}
                title={t('trips.emptyTitle')}
                body={t('trips.emptyBody')}
                actionLabel={t('trips.bookTruck')}
                onAction={() => navigate('/buyer/book-shipment')}
              />
            )
          ) : (
            <ul className="space-y-3">
              {list.map((o) =>
                isFreight(o) ? (
                  <FreightRow key={o._id} o={o} lng={i18n.language} />
                ) : (
                  <ProductRow key={o._id} o={o} lng={i18n.language} onReview={setReviewTarget} onReorder={handleReorder} />
                )
              )}
            </ul>
          )}
        </div>
      </div>

      {reviewTarget && (
        <ReviewModal
          title={t('dashboard:buyer.rateTitle', 'Rate this shipper')}
          subtitle={t('dashboard:buyer.rateSubtitle', {
            amount: reviewTarget.productTotal,
            defaultValue: `For your ₹${reviewTarget.productTotal} order`,
          })}
          onSubmit={async (rating, comment) => {
            await reviewOrderShipper(reviewTarget._id, rating, comment);
            setOrders((prev) => prev.map((o) => (o._id === reviewTarget._id ? { ...o, hasReview: true } : o)));
          }}
          onClose={() => setReviewTarget(null)}
        />
      )}
    </DashboardLayout>
  );
};

export default BuyerDashboard;
