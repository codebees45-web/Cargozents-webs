import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, FileCheck2, MessageSquareWarning, Truck, Wallet } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import StickyActionBar from '../components/ui/StickyActionBar';
import Skeleton from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { rupees, timeSince } from '../utils/adminFormat';

const POLL_MS = 60000;

function QueueCard({ to, icon: Icon, label, count, detail, oldest, loading }) {
  const { t } = useTranslation('common');
  return (
    <Link
      to={to}
      className={`flex min-h-[148px] flex-col rounded-2xl border bg-background p-4 transition hover:border-primary/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        count > 0 ? 'border-primary/25' : 'border-primary/10'
      }`}
    >
      <span className="flex items-center gap-2 text-sm font-semibold text-primary">
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {label}
        <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      </span>
      {loading ? (
        <>
          <Skeleton className="mt-3 h-8 w-16" />
          <Skeleton className="mt-3 h-4 w-3/4" />
        </>
      ) : (
        <>
          <span className="mt-2 font-display text-3xl font-bold text-primary">{count}</span>
          {detail && <span className="mt-1 text-sm text-primary">{detail}</span>}
          <span className="mt-auto pt-2 text-sm text-muted">{count > 0 && oldest ? t('admin.oldest', { item: oldest }) : t('admin.nothingWaiting')}</span>
        </>
      )}
    </Link>
  );
}

/** Admin home: the four queues to clear, each with its count and oldest item. */
export default function AdminDashboard() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const [queue, setQueue] = useState(null);
  const [urgent, setUrgent] = useState(null);
  const [failed, setFailed] = useState(null);
  const loaded = useRef(false);

  const load = useCallback(async () => {
    try {
      const [q, u] = await Promise.all([
        api.get('/admin/queue'),
        api.get('/admin/shipments', { params: { view: 'needsAdmin', page: 1, limit: 5 } }),
      ]);
      setQueue(q.data.queue);
      setUrgent(u.data.shipments || []);
      loaded.current = true;
      setFailed(null);
    } catch (err) {
      // A failed refresh keeps what is on screen.
      if (!loaded.current) setFailed(err?.response?.status === 403 ? 'forbidden' : 'error');
    }
  }, []);
  useVisiblePolling(load, POLL_MS);

  const loading = !queue && !failed;
  const ago = (d) => timeSince(d, i18n.language);
  const trucks = queue?.trucks;
  const review = queue?.review;

  const truckOldest = trucks?.oldest && `${t('admin.route', { from: trucks.oldest.from || '—', to: trucks.oldest.to || '—' })} · ${ago(trucks.oldest.since)}`;
  const reviewOldest = review?.oldest && `${t(`admin.kind_${review.oldest.kind}`)}${review.oldest.name ? ` · ${review.oldest.name}` : ''} · ${ago(review.oldest.since)}`;
  const payoutOldest = queue?.payouts?.oldest && `${queue.payouts.oldest.name || '—'} · ${rupees(queue.payouts.oldest.amount)} · ${ago(queue.payouts.oldest.since)}`;
  const complaintOldest = queue?.complaints?.oldest && `${queue.complaints.oldest.subject} · ${ago(queue.complaints.oldest.since)}`;

  const next =
    trucks?.oldest
      ? { label: t('admin.assignOldest'), to: `/admin/shipments/${trucks.oldest.id}` }
      : review?.count
      ? { label: t('admin.reviewNext'), to: review.oldest ? `/admin/drivers?open=${review.oldest.kind}:${review.oldest.id}` : '/admin/drivers' }
      : null;

  return (
    <DashboardLayout title={t('admin.homeTitle')} subtitle={t('admin.homeSubtitle')}>
      {failed ? (
        <ErrorState body={failed === 'forbidden' ? t('admin.notAdmin') : undefined} onRetry={load} />
      ) : (
        <div className="space-y-8">
          <section aria-label={t('admin.queues')} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <QueueCard
              to="/admin/shipments"
              icon={Truck}
              label={t('admin.qTrucks')}
              loading={loading}
              count={trucks?.count || 0}
              detail={trucks?.needsAdmin ? t('admin.qTrucksDetail', { count: trucks.needsAdmin }) : null}
              oldest={truckOldest}
            />
            <QueueCard
              to="/admin/drivers"
              icon={FileCheck2}
              label={t('admin.qReview')}
              loading={loading}
              count={review?.count || 0}
              detail={review?.count ? t('admin.qReviewDetail', { documents: review.documents, trucks: review.trucks, drivers: review.drivers }) : null}
              oldest={reviewOldest}
            />
            <QueueCard
              to="/admin/payouts"
              icon={Wallet}
              label={t('admin.qPayouts')}
              loading={loading}
              count={queue?.payouts?.count || 0}
              detail={queue?.payouts?.count ? t('admin.qPayoutsDetail', { amount: rupees(queue.payouts.amount) }) : null}
              oldest={payoutOldest}
            />
            <QueueCard
              to="/admin/complaints"
              icon={MessageSquareWarning}
              label={t('admin.qComplaints')}
              loading={loading}
              count={queue?.complaints?.count || 0}
              oldest={complaintOldest}
            />
          </section>

          {urgent?.length > 0 && (
            <section aria-labelledby="urgent-heading">
              <h2 id="urgent-heading" className="font-display text-lg font-semibold text-primary">
                {t('admin.urgentTitle')}
              </h2>
              <p className="mt-1 text-sm text-muted">{t('admin.urgentBody')}</p>
              <ul className="mt-3 divide-y divide-primary/10 rounded-2xl border border-primary/10 bg-background">
                {urgent.map((s) => (
                  <li key={s._id}>
                    <Link
                      to={`/admin/shipments/${s._id}`}
                      className="flex min-h-[56px] items-center gap-3 px-4 py-3 transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold text-primary">
                          {t('admin.route', { from: s.pickup?.city || '—', to: s.drop?.city || '—' })}
                        </span>
                        <span className="block text-sm text-muted">
                          {t(s.source === 'freight' ? 'admin.freightBooking' : 'admin.shipment')} · {t('admin.waitingSince', { time: ago(s.createdAt) })}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-primary underline underline-offset-4">{t('admin.assign')}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {next && <StickyActionBar keepTabs primary={{ label: next.label, onClick: () => navigate(next.to) }} />}
    </DashboardLayout>
  );
}
