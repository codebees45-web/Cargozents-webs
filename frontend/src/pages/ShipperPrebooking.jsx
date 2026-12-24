import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RefreshCw, Route } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import PrebookJobCard, { PrebookHowItWorks } from '../components/prebook/PrebookJobCard';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import usePrebookChecks from '../hooks/usePrebookChecks';
import api from '../services/api';
import { dateTime } from '../utils/adminFormat';

const hasPickup = (s) => s.pickup?.location?.coordinates?.length === 2;

/** A shipper's shipments still waiting for a truck, with trucks finishing nearby. */
export default function ShipperPrebooking() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const typeLabel = useTruckTypeLabel();
  const [shipments, setShipments] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const { data } = await api.get('/shipments/mine');
      setShipments(data.shipments || []);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Waiting for a truck, or already pre-booked onto one finishing nearby.
  const shown = useMemo(
    () => (shipments || []).filter((s) => s.status === 'requested' || (s.status === 'assigned' && s.isPrebooking)),
    [shipments]
  );
  const jobs = useMemo(
    () =>
      shown
        .filter((s) => s.status === 'requested' && hasPickup(s))
        .map((s) => ({ id: s._id, lng: s.pickup.location.coordinates[0], lat: s.pickup.location.coordinates[1], vehicleType: s.vehicleRequired, weight: s.weight })),
    [shown]
  );
  const { checks, recheck } = usePrebookChecks(jobs);

  return (
    <DashboardLayout title={t('prebook.title')} subtitle={t('prebook.subtitle')}>
      <div className="mx-auto max-w-2xl">
        <PrebookHowItWorks />
        {failed && !shipments ? (
          <ErrorState onRetry={load} />
        ) : !shipments ? (
          <SkeletonList count={2} label={t('ui.loading')} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={Route}
            title={t('prebook.noneTitle')}
            body={t('prebook.noneBodyShipper')}
            actionLabel={t('prebook.postAction')}
            onAction={() => navigate('/shipper/post-shipment')}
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
              {shown.map((s) => (
                <PrebookJobCard
                  key={s._id}
                  title={t('admin.route', { from: s.pickup?.city || '—', to: s.drop?.city || '—' })}
                  meta={[
                    typeLabel(s.vehicleRequired),
                    s.weight ? t('ui.kg', { kg: Number(s.weight).toLocaleString('en-IN') }) : '',
                    s.scheduledDate ? t('prebook.pickupOn', { date: dateTime(s.scheduledDate, i18n.language) }) : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  badge={<StatusBadge status={s.status} />}
                  check={checks[s._id]}
                  prebooked={s.status === 'assigned'}
                  to={`/shipper/shipments/${s._id}/track`}
                />
              ))}
            </ul>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
