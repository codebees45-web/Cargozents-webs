import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Wallet, CalendarDays, Banknote, CheckCircle2 } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import api from '../services/api';

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const formatDate = (d, lng) =>
  new Date(d).toLocaleDateString(lng === 'en' ? 'en-IN' : lng, { day: 'numeric', month: 'short', year: 'numeric' });

/** Driver wallet: earnings from delivered trips and withdrawal requests. */
export default function DriverWallet() {
  const { t, i18n } = useTranslation('common');
  const [wallet, setWallet] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    api
      .get('/drivers/wallet')
      .then((res) => setWallet(res.data.wallet))
      .catch(() => setFailed(true));
  }, []);

  useEffect(load, [load]);

  const loading = wallet === null && !failed;

  return (
    <DashboardLayout title={t('driver.walletTitle')} subtitle={t('driver.walletSubtitle')}>
      <div className="mx-auto max-w-2xl space-y-6">
        {failed ? (
          <ErrorState onRetry={load} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <StatCard icon={Wallet} label={t('driver.available')} value={wallet && rupees(wallet.availableBalance)} loading={loading} />
              <StatCard icon={CalendarDays} label={t('driver.thisMonth')} value={wallet && rupees(wallet.thisMonthEarnings)} loading={loading} />
              <StatCard icon={Banknote} label={t('driver.totalEarnings')} value={wallet && rupees(wallet.totalEarnings)} loading={loading} />
              <StatCard icon={CheckCircle2} label={t('driver.completedTrips')} value={wallet?.completedTrips} loading={loading} />
            </div>

            <section aria-labelledby="tx-heading">
              <h2 id="tx-heading" className="font-display text-lg font-semibold text-primary">
                {t('driver.transactions')}
              </h2>
              <div className="mt-3">
                {loading ? (
                  <SkeletonList count={3} label={t('ui.loading')} />
                ) : wallet.transactions.length === 0 ? (
                  <EmptyState icon={Wallet} title={t('driver.noEarnings')} body={t('driver.noEarningsBody')} />
                ) : (
                  <ul className="divide-y divide-primary/10 rounded-2xl border border-primary/10">
                    {wallet.transactions.map((tx) => (
                      <li key={tx.shipmentId} className="flex items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-primary">{tx.route}</p>
                          <p className="text-sm text-muted">
                            {[tx.goodsType, tx.isBackhaulMatch ? t('driver.onWayBack') : null, formatDate(tx.deliveredAt, i18n.language)]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <span className="shrink-0 font-display text-lg font-bold text-primary">+{rupees(tx.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {wallet?.payouts?.length > 0 && (
              <section aria-labelledby="payout-heading">
                <h2 id="payout-heading" className="font-display text-lg font-semibold text-primary">
                  {t('driver.payouts')}
                </h2>
                <ul className="mt-3 divide-y divide-primary/10 rounded-2xl border border-primary/10">
                  {wallet.payouts.map((p) => (
                    <li key={p._id} className="px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm text-muted">{formatDate(p.createdAt, i18n.language)}</span>
                        <StatusBadge status={p.status} />
                        <span className="font-semibold text-primary">{rupees(p.amount)}</span>
                      </div>
                      {p.status === 'rejected' && p.notes && (
                        <p className="mt-2 text-sm text-primary">{t('driver.payoutRejectedNote', { note: p.notes })}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <p className="text-sm text-muted">{t('driver.walletNote')}</p>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
