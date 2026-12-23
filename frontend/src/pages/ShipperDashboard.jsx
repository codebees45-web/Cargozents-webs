import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ClipboardCheck, PackagePlus, Search, Truck, Upload, CheckCircle2, ChevronRight } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import StatCard from '../components/ui/StatCard';
import StickyActionBar from '../components/ui/StickyActionBar';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import ShipmentListItem, { ACTIVE_SHIPMENT } from '../components/shipper/ShipmentListItem';
import api from '../services/api';
import { getReceivedOrders } from '../services/orderService';
import { useAuth } from '../hooks/useAuth';
import useVisiblePolling from '../hooks/useVisiblePolling';

const POLL_MS = 60000;
const shortId = (id) => `#${String(id).slice(-6).toUpperCase()}`;

/** One task the shipper should do next, as a full-width row. */
function TaskRow({ to, icon: Icon, title, body }) {
  return (
    <Link
      to={to}
      className="flex min-h-[64px] items-center gap-3 rounded-2xl border border-primary/10 bg-background p-4 transition hover:border-primary/30 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
    >
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-primary">{title}</span>
        {body && <span className="block truncate text-sm text-muted">{body}</span>}
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </Link>
  );
}

/** Shipper home: what needs doing now, then trips on the road. */
export default function ShipperDashboard() {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null); // { shipments, orders }
  const [failed, setFailed] = useState(false);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    try {
      const [s, o] = await Promise.all([api.get('/shipments/mine'), getReceivedOrders()]);
      setData({ shipments: s.data.shipments || [], orders: o.data.orders || [] });
      loaded.current = true;
      setFailed(false);
    } catch {
      // A failed background refresh keeps showing what we already have.
      if (!loaded.current) setFailed(true);
    }
  }, []);

  useVisiblePolling(load, POLL_MS);

  const shipments = data?.shipments || [];
  const orders = data?.orders || [];
  const looking = shipments.filter((s) => s.status === 'requested');
  const onRoad = shipments.filter((s) => ACTIVE_SHIPMENT.includes(s.status));
  const toConfirm = orders.filter((o) => o.status === 'placed');
  const toShip = orders.filter((o) => o.status === 'confirmed_by_shipper');
  const firstName = user?.name?.split(' ')[0] || '';

  const tasks = [
    ...toConfirm.map((o) => ({
      key: `c-${o._id}`,
      to: `/shipper/orders?status=placed`,
      icon: ClipboardCheck,
      title: t('shipper.taskConfirm', { id: shortId(o._id) }),
      body: [o.buyer?.name, o.productTotal ? `₹${Number(o.productTotal).toLocaleString('en-IN')}` : ''].filter(Boolean).join(' · '),
    })),
    ...toShip.map((o) => ({
      key: `s-${o._id}`,
      to: `/shipper/post-shipment?orderId=${o._id}`,
      icon: PackagePlus,
      title: t('shipper.taskShip', { id: shortId(o._id) }),
      body: o.deliveryAddress?.city ? t('shipper.toCity', { city: o.deliveryAddress.city }) : '',
    })),
  ];

  return (
    <DashboardLayout
      title={firstName ? t('shipper.hello', { name: firstName }) : t('tabs.home')}
      subtitle={t('shipper.homeSubtitle')}
    >
      <div className="mx-auto max-w-2xl space-y-8">
        {data === null && !failed ? (
          <SkeletonList count={3} label={t('ui.loading')} />
        ) : failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3">
              <StatCard label={t('shipper.statLooking')} value={looking.length} icon={Search} onClick={() => navigate('/shipper/shipments?status=requested')} />
              <StatCard label={t('shipper.statOnRoad')} value={onRoad.length} icon={Truck} onClick={() => navigate('/shipper/shipments')} />
              <StatCard label={t('shipper.statNewOrders')} value={toConfirm.length} icon={ClipboardCheck} onClick={() => navigate('/shipper/orders?status=placed')} />
            </div>

            <section aria-labelledby="todo-heading">
              <h2 id="todo-heading" className="font-display text-lg font-semibold text-primary">
                {t('shipper.needsYou')}
              </h2>
              {tasks.length === 0 ? (
                <p className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-primary/15 p-4 text-sm text-muted">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  {t('shipper.allCaughtUp')}
                </p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {tasks.slice(0, 5).map(({ key, ...task }) => (
                    <li key={key}>
                      <TaskRow {...task} />
                    </li>
                  ))}
                  {tasks.length > 5 && (
                    <li>
                      <Link to="/shipper/orders" className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline">
                        {t('shipper.moreTasks', { count: tasks.length - 5 })}
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </section>

            {[...onRoad, ...looking].length > 0 && (
              <section aria-labelledby="road-heading">
                <h2 id="road-heading" className="font-display text-lg font-semibold text-primary">
                  {t('shipper.currentShipments')}
                </h2>
                <ul className="mt-3 space-y-3">
                  {[...onRoad, ...looking].slice(0, 5).map((s) => (
                    <li key={s._id}>
                      <ShipmentListItem shipment={s} highlight={ACTIVE_SHIPMENT.includes(s.status)} />
                    </li>
                  ))}
                </ul>
                <Link to="/shipper/shipments" className="mt-2 inline-flex min-h-[44px] items-center text-sm font-semibold text-primary underline">
                  {t('shipper.allShipments')}
                </Link>
              </section>
            )}

            <Link
              to="/shipper/bulk-upload"
              className="flex min-h-[44px] items-center gap-2 text-sm font-semibold text-primary underline"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t('shipper.bulkLink')}
            </Link>
          </>
        )}
      </div>

      <StickyActionBar keepTabs primary={{ label: t('shipper.postShipment'), onClick: () => navigate('/shipper/post-shipment') }} />
    </DashboardLayout>
  );
}
