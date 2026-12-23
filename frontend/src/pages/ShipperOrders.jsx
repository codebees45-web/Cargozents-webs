import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ClipboardList, Download, Phone, Search } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { getReceivedOrders, confirmOrder } from '../services/orderService';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { toCsv, downloadCsv } from '../utils/csv';
import { flash } from '../utils/flash';

const POLL_MS = 60000;
const IN_PROGRESS = ['awaiting_shipment', 'shipment_requested', 'out_for_delivery'];
const FILTERS = [
  { value: 'placed', labelKey: 'shipper.ordersNew', test: (o) => o.status === 'placed' },
  { value: 'confirmed_by_shipper', labelKey: 'shipper.ordersToShip', test: (o) => o.status === 'confirmed_by_shipper' },
  { value: 'progress', labelKey: 'shipper.ordersMoving', test: (o) => IN_PROGRESS.includes(o.status) },
  { value: 'delivered', labelKey: 'shipper.filterDelivered', test: (o) => o.status === 'delivered' },
  { value: 'cancelled', labelKey: 'shipper.ordersCancelled', test: (o) => o.status === 'cancelled' },
  { value: 'all', labelKey: 'shipper.filterAll', test: () => true },
];

const money = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const shortId = (id) => `#${String(id).slice(-6).toUpperCase()}`;

/** Buyer orders for this shipper's products, with the next step on each. */
export default function ShipperOrders() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const loaded = useRef(false);

  const filter = FILTERS.find((f) => f.value === params.get('status')) || FILTERS[5];
  const setFilter = (value) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('status', value);
        return p;
      },
      { replace: true }
    );

  const load = useCallback(async () => {
    try {
      const { data } = await getReceivedOrders();
      setOrders(data.orders || []);
      loaded.current = true;
      setFailed(false);
    } catch {
      if (!loaded.current) setFailed(true);
    }
  }, []);

  useVisiblePolling(load, POLL_MS);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.value, (orders || []).filter(f.test).length])),
    [orders]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (orders || [])
      .filter(filter.test)
      .filter((o) => !q || [o._id, o.buyer?.name, o.deliveryAddress?.city].some((v) => v && String(v).toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [orders, filter, query]);

  const confirm = async (order) => {
    setBusyId(order._id);
    try {
      const { data } = await confirmOrder(order._id);
      setOrders((prev) => prev.map((o) => (o._id === order._id ? data.order : o)));
      flash.success(t('shipper.orderConfirmed', { id: shortId(order._id) }));
    } catch (err) {
      flash.error(err.response?.data?.message || t('shipper.confirmFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const exportCsv = () => {
    const csv = toCsv(
      ['Order', 'Buyer', 'Items', 'Total (INR)', 'Payment', 'Status', 'Placed on'],
      visible.map((o) => [o._id, o.buyer?.name, o.items?.length ?? 0, o.productTotal, o.productPaymentStatus, o.status, String(o.createdAt || '').slice(0, 10)])
    );
    downloadCsv(csv, `orders-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  const dateOf = (d) => new Date(d).toLocaleDateString(i18n.language === 'en' ? 'en-IN' : i18n.language, { day: 'numeric', month: 'short' });

  return (
    <DashboardLayout title={t('shipper.ordersTitle')} subtitle={t('shipper.ordersSubtitle')}>
      <div className="mx-auto max-w-2xl">
        {orders === null && !failed ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : failed ? (
          <ErrorState onRetry={load} />
        ) : orders.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={t('shipper.noOrdersTitle')}
            body={t('shipper.noOrdersBody')}
            actionLabel={t('shipper.manageProducts')}
            onAction={() => navigate('/shipper/products')}
          />
        ) : (
          <>
            <div role="group" aria-label={t('shipper.filterLabel')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter.value === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    filter.value === f.value ? 'border-primary bg-primary text-background' : 'border-primary/15 text-primary hover:border-primary/40'
                  }`}
                >
                  {t(f.labelKey)} ({counts[f.value]})
                </button>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <label htmlFor="order-search" className="sr-only">
                {t('shipper.searchOrders')}
              </label>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="order-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('shipper.searchOrders')}
                  className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-10 pr-4 text-base text-primary outline-none placeholder:text-muted focus:border-primary"
                />
              </div>
              <button
                type="button"
                onClick={exportCsv}
                disabled={!visible.length}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('shipper.exportCsv')}</span>
                <span className="sr-only sm:hidden">{t('shipper.exportCsv')}</span>
              </button>
            </div>

            {visible.length === 0 ? (
              <p className="mt-6 text-sm text-muted">{t('shipper.noMatch')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {visible.map((o) => {
                  const open = openId === o._id;
                  const itemCount = o.items?.length ?? 0;
                  return (
                    <li key={o._id} className={`rounded-2xl border bg-background ${o.status === 'placed' ? 'border-2 border-accent' : 'border-primary/10'}`}>
                      <button
                        type="button"
                        aria-expanded={open}
                        aria-controls={`order-${o._id}`}
                        onClick={() => setOpenId(open ? null : o._id)}
                        className="flex min-h-[72px] w-full items-start gap-3 rounded-2xl p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-primary">
                            {shortId(o._id)} · {o.buyer?.name || t('shipper.buyer')}
                          </span>
                          <span className="mt-0.5 block text-sm text-muted">
                            {dateOf(o.createdAt)} · {t('shipper.itemCount', { count: itemCount })}
                          </span>
                          <span className="mt-2 flex flex-wrap gap-2">
                            <StatusBadge status={o.status} />
                            {o.productPaymentStatus && <StatusBadge status={o.productPaymentStatus} />}
                          </span>
                        </span>
                        <span className="shrink-0 font-display text-base font-bold text-primary">{money(o.productTotal)}</span>
                        <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-muted transition motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>

                      {open && (
                        <div id={`order-${o._id}`} className="space-y-3 border-t border-primary/10 px-4 pb-4 pt-3 text-sm">
                          <ul className="space-y-1">
                            {(o.items || []).map((item, idx) => (
                              <li key={idx} className="flex justify-between gap-3">
                                <span className="text-primary">
                                  {item.product?.name || t('shipper.product')} × {item.quantity}
                                </span>
                                <span className="text-muted">{money(item.priceAtPurchase * item.quantity)}</span>
                              </li>
                            ))}
                          </ul>
                          {o.deliveryAddress && (
                            <p className="text-muted">
                              {[o.deliveryAddress.line1, o.deliveryAddress.city, o.deliveryAddress.state, o.deliveryAddress.pincode].filter(Boolean).join(', ')}
                            </p>
                          )}
                          {o.buyer?.phone && (
                            <a href={`tel:${o.buyer.phone}`} className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-primary underline">
                              <Phone className="h-4 w-4" aria-hidden="true" />
                              {t('ui.call', { name: o.buyer.name || t('shipper.buyer') })}
                            </a>
                          )}
                        </div>
                      )}

                      {(o.status === 'placed' || o.status === 'confirmed_by_shipper') && (
                        <div className="px-4 pb-4">
                          {o.status === 'placed' ? (
                            <button
                              type="button"
                              onClick={() => confirm(o)}
                              disabled={busyId === o._id}
                              className="min-h-[48px] w-full rounded-xl border-2 border-primary px-5 text-base font-bold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              {busyId === o._id ? t('ui.loading') : t('shipper.confirmOrder')}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate(`/shipper/post-shipment?orderId=${o._id}`)}
                              className="min-h-[48px] w-full rounded-xl border-2 border-primary px-5 text-base font-bold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                            >
                              {t('shipper.bookTruck')}
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
