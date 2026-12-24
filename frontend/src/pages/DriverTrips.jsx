import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Truck, ChevronRight, History } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import StarRating from '../components/common/StarRating';
import TripRouteMap from '../components/common/TripRouteMap';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { ACTIVE, CLOSED } from '../hooks/useDriverJobs';
import { goodsText } from '../utils/goods';

const formatDate = (d, lng) =>
  new Date(d).toLocaleDateString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', year: 'numeric' });

/** Driver trips: the current one on top, then history. */
export default function DriverTrips() {
  const { t, i18n } = useTranslation('common');
  const { user } = useAuth();
  const [trips, setTrips] = useState(null);
  const [reviews, setReviews] = useState({});
  const [failed, setFailed] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [mine, rev] = await Promise.all([
        api.get('/shipments/assigned-to-me'),
        api.get(`/reviews/user/${user.id || user._id}`).catch(() => ({ data: { reviews: [] } })),
      ]);
      setTrips(mine.data.shipments || []);
      const by = {};
      (rev.data.reviews || []).forEach((r) => r.shipment && (by[r.shipment] = r));
      setReviews(by);
    } catch {
      setFailed(true);
    }
  }, [user.id, user._id]);

  useEffect(() => {
    load();
  }, [load]);

  const current = trips?.filter((s) => ACTIVE.includes(s.status)) || [];
  const past = trips?.filter((s) => CLOSED.includes(s.status)) || [];

  return (
    <DashboardLayout title={t('driver.tripsTitle')} subtitle={t('driver.tripsSubtitle')}>
      <div className="mx-auto max-w-2xl space-y-6">
        {trips === null && !failed ? (
          <SkeletonList count={3} label={t('ui.loading')} />
        ) : failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <>
            {current.length > 0 && (
              <section aria-labelledby="current-heading">
                <h2 id="current-heading" className="font-display text-lg font-semibold text-primary">
                  {t('driver.current')}
                </h2>
                <ul className="mt-3 space-y-3">
                  {current.map((s) => (
                    <li key={s._id}>
                      <Link
                        to={`/driver/trip/${s._id}`}
                        className="flex items-center gap-3 rounded-2xl border-2 border-accent bg-secondary p-4 transition hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <Truck className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-primary">
                            {s.pickup?.city} → {s.drop?.city}
                          </span>
                          <StatusBadge status={s.status} className="mt-2" />
                        </span>
                        <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="history-heading">
              <h2 id="history-heading" className="font-display text-lg font-semibold text-primary">
                {t('driver.history')}
              </h2>
              <div className="mt-3">
                {past.length === 0 ? (
                  <EmptyState icon={History} title={t('driver.noTrips')} body={t('driver.noTripsBody')} />
                ) : (
                  <ul className="space-y-3">
                    {past.map((s) => (
                      <li key={s._id} className="rounded-2xl border border-primary/10 bg-background p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-primary">
                              {s.pickup?.city} → {s.drop?.city}
                            </p>
                            <p className="mt-0.5 text-sm text-muted">
                              {goodsText(t, s)} · {Number(s.weight || 0).toLocaleString('en-IN')} kg · {formatDate(s.updatedAt, i18n.language)}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <StatusBadge status={s.status} />
                              <span className="text-sm font-bold text-primary">
                                ₹{Number(s.finalPrice ?? s.estimatedPrice ?? 0).toLocaleString('en-IN')}
                              </span>
                              {reviews[s._id] && <StarRating value={reviews[s._id].rating} size="text-sm" showValue />}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedId((x) => (x === s._id ? null : s._id))}
                            aria-expanded={expandedId === s._id}
                            className="min-h-[44px] rounded-xl border border-primary/15 px-4 text-sm font-semibold text-primary hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            {expandedId === s._id ? t('driver.hideRoute') : t('driver.viewRoute')}
                          </button>
                        </div>
                        {expandedId === s._id && <TripRouteMap shipmentId={s._id} />}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
