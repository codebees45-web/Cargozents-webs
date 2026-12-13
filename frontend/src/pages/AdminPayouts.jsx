import { useTranslation } from 'react-i18next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import api from '../services/api';

const AdminPayouts = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [payouts, setPayouts] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/admin/payouts');
      setPayouts(data.payouts || []);
      setError('');
    } catch {
      setError('Could not load payouts.');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleProcess = async (id, status) => {
    setBusy(true);
    try {
      await api.patch(`/admin/payouts/${id}`, { status });
      await load();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to process payout');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardLayout title={t('dashboard:auto.driverpayouts', "Driver Payouts")} subtitle={t('dashboard:auto.reviewandproces', "Review and process withdrawal requests from drivers.")}>
      {error && <p className="mb-4 text-sm text-danger">{error}</p>}

      {payouts === null ? (
        <TruckLoader />
      ) : payouts.length === 0 ? (
        <EmptyState title={t('dashboard:auto.nopayouts', "No payouts")} body={t('dashboard:auto.therearenopayou', "There are no payout requests yet.")} />
      ) : (
        <div className="space-y-4">
          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {payouts.map((p) => (
              <div key={p._id} className="rounded-xl border border-primary/10 bg-white p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary truncate">{p.driver?.name || 'Unknown'}</p>
                    <p className="text-xs text-[#5B7A70]">{p.driver?.phone || '—'} · {new Date(p.createdAt).toLocaleDateString()}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                      p.status === 'completed'
                        ? 'bg-success/10 text-success'
                        : p.status === 'rejected'
                        ? 'bg-danger/10 text-danger'
                        : 'bg-warning/10 text-warning'
                    }`}
                  >
                    {p.status.toUpperCase()}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5B7A70]">
                  <span className="truncate">{p.bankDetails?.upiId ? `UPI: ${p.bankDetails.upiId}` : '—'}</span>
                  <span className="font-display text-base font-bold text-success shrink-0">₹{p.amount.toLocaleString()}</span>
                </div>
                {p.status === 'pending' && (
                  <div className="flex gap-2 pt-1">
                    <button
                      disabled={busy}
                      onClick={() => handleProcess(p._id, 'completed')}
                      className="flex-1 min-h-[44px] rounded-lg bg-success px-3 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                    >{t('dashboard:auto.markpaid', "Mark Paid")}</button>
                    <button
                      disabled={busy}
                      onClick={() => handleProcess(p._id, 'rejected')}
                      className="flex-1 min-h-[44px] rounded-lg bg-danger/10 px-3 py-2 text-xs font-semibold text-danger transition hover:bg-danger/20 disabled:opacity-50"
                    >{t('dashboard:auto.reject', "Reject")}</button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-xl border border-primary/10 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-secondary/10 font-mono-ls text-[11px] text-[#5B7A70]">
              <tr>
                <th className="px-4 py-3 font-medium">{t('dashboard:auto.driver', "DRIVER")}</th>
                <th className="px-4 py-3 font-medium">{t('dashboard:auto.amount', "AMOUNT")}</th>
                <th className="px-4 py-3 font-medium">BANK/UPI</th>
                <th className="px-4 py-3 font-medium">{t('dashboard:auto.requested', "REQUESTED")}</th>
                <th className="px-4 py-3 font-medium">{t('dashboard:auto.status', "STATUS")}</th>
                <th className="px-4 py-3 font-medium">{t('dashboard:auto.action', "ACTION")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/5">
              {payouts.map((p) => (
                <tr key={p._id} className="transition hover:bg-secondary/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-primary">{p.driver?.name || 'Unknown'}</p>
                    <p className="text-xs text-[#5B7A70]">{p.driver?.phone}</p>
                  </td>
                  <td className="px-4 py-3 font-display text-base font-bold text-success">
                    ₹{p.amount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5B7A70]">
                    {p.bankDetails?.upiId ? `UPI: ${p.bankDetails.upiId}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#5B7A70]">
                    {new Date(p.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        p.status === 'completed'
                          ? 'bg-success/10 text-success'
                          : p.status === 'rejected'
                          ? 'bg-danger/10 text-danger'
                          : 'bg-warning/10 text-warning'
                      }`}
                    >
                      {p.status.toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {p.status === 'pending' && (
                      <div className="flex gap-2">
                        <button
                          disabled={busy}
                          onClick={() => handleProcess(p._id, 'completed')}
                          className="rounded bg-success px-3 py-1 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                        >{t('dashboard:auto.markpaid', "Mark Paid")}</button>
                        <button
                          disabled={busy}
                          onClick={() => handleProcess(p._id, 'rejected')}
                          className="rounded bg-danger/10 px-3 py-1 text-xs font-semibold text-danger transition hover:bg-danger/20 disabled:opacity-50"
                        >{t('dashboard:auto.reject', "Reject")}</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      )}
    </DashboardLayout>
  );
};

export default AdminPayouts;
