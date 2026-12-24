import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Route } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import PrebookJobCard, { PrebookHowItWorks } from '../components/prebook/PrebookJobCard';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import usePrebookChecks from '../hooks/usePrebookChecks';
import api from '../services/api';
import { dateTime } from '../utils/adminFormat';

// Freight orders that do not have a truck yet.
const WAITING = ['submitted', 'admin review', 'approved'];
const isWaiting = (o) =>
  o.orderType === 'shipment' &&
  WAITING.includes(String(o.tracking?.currentStatus || '').toLowerCase()) &&
  Number.isFinite(o.pickup?.latitude) &&
  Number.isFinite(o.pickup?.longitude);

/** A buyer's freight bookings still waiting for a truck, with trucks finishing nearby. */
export default function BuyerPrebooking() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [orders, setOrders] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/orders/my-orders');
      setOrders(data.orders || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const waiting = useMemo(() => (orders || []).filter(isWaiting), [orders]);
  const jobs = useMemo(() => waiting.map((o) => ({ id: o._id, lng: o.pickup.longitude, lat: o.pickup.latitude })), [waiting]);
  const { checks, recheck } = usePrebookChecks(jobs);

  return (
    <DashboardLayout title={t('prebook.title')} subtitle={t('prebook.subtitle')}>
      <div className="mx-auto max-w-2xl">
        <PrebookHowItWorks />
        {failed && !orders ? (
          <ErrorState onRetry={load} />
        ) : !orders ? (
          <SkeletonList count={2} label={t('ui.loading')} />
        ) : waiting.length === 0 ? (
          <EmptyState
            icon={Route}
            title={t('prebook.noneTitle')}
            body={t('prebook.noneBodyBuyer')}
            actionLabel={t('prebook.bookAction')}
            onAction={() => navigate('/buyer/book-shipment')}
          />
        ) : (
          <>
            <div className="mb-3 flex justify-end">
              <button
                type="button"
                onClick={recheck}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                {t('prebook.refresh')}
              </button>
            </div>
            <ul className="space-y-3">
              {waiting.map((o) => (
                <PrebookJobCard
                  key={o._id}
                  title={[o.pickup?.city, o.delivery?.city].every(Boolean) ? t('admin.route', { from: o.pickup.city, to: o.delivery.city }) : o.goods?.name || t('prebook.freightJob')}
                  meta={[o.goods?.name, o.createdAt ? dateTime(o.createdAt, i18n.language) : ''].filter(Boolean).join(' · ')}
                  check={checks[o._id]}
                  to={`/buyer/orders/${o._id}`}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
