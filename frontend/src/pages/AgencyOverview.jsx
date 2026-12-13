import { useTranslation } from 'react-i18next';
import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { getAgencyFleetStats } from '../services/agencyService';
import DriverLeaderboard from '../components/dashboard/DriverLeaderboard';

const currency = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const StatField = ({ label, value, accentValue = false }) => (
  <div className="rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
    <p className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{label}</p>
    <p className={`mt-1 font-display text-2xl font-bold ${accentValue ? 'text-accent' : 'text-primary'}`}>
      {value}
    </p>
  </div>
);

const AgencyOverview = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [recentOrders, setRecentOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [fleetSummary, setFleetSummary] = useState(null);
  const [trucks, setTrucks] = useState([]);
  const [fleetError, setFleetError] = useState('');
  
  const [drivers, setDrivers] = useState([]);

  useEffect(() => {
    fetchOverviewOrders();
    fetchFleetStats();
    fetchDrivers();
  }, []);

  const fetchOverviewOrders = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get('/orders/received');
      setRecentOrders(response.data.orders || []);
    } catch (err) {
      console.error('Error fetching overview orders:', err);
      const message =
        err.response?.status === 401
          ? 'Session invalid or expired. Please re-login.'
          : err.response?.status === 403
          ? "Your account isn't authorized for this route yet."
          : err.response?.data?.message || err.message || 'Could not load recent orders.';
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFleetStats = async () => {
    try {
      const { data } = await getAgencyFleetStats();
      setFleetSummary(data.summary);
      setTrucks(data.trucks || []);
    } catch (err) {
      console.error('Error fetching fleet stats:', err);
      setFleetError('Could not load fleet performance right now.');
    }
  };

  const fetchDrivers = async () => {
    try {
      const response = await api.get('/agency/drivers');
      setDrivers(response.data.drivers || []);
    } catch (err) {
      console.error('Error fetching drivers:', err);
    }
  };

  const getStatusStyle = (status) => {
    const normalizedStatus = (status || 'pending').toLowerCase();

    switch (normalizedStatus) {
      case 'completed':
      case 'delivered':
        return 'bg-success/10 text-success border-success/20';
      case 'in transit':
      case 'dispatched':
        return 'bg-accent/10 text-accent border-accent/20';
      case 'pending':
        return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
      case 'cancelled':
        return 'bg-danger/10 text-danger border-danger/20';
      default:
        return 'bg-primary/5 text-[#5B7A70] border-primary/10';
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.agencyoverview', "Agency Overview")}</h2>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        <StatField label={t('dashboard:auto.totalorders', "TOTAL ORDERS")} value={isLoading || error ? '—' : recentOrders.length} />
        <StatField
          label={t('dashboard:auto.activetrucks', "ACTIVE TRUCKS")}
          value={fleetSummary ? `${fleetSummary.activeTrucks} / ${fleetSummary.fleetSize}` : fleetError ? '—' : '…'}
          accentValue
        />
        <StatField
          label={t('dashboard:auto.fleetrevenuedel', "FLEET REVENUE (DELIVERED)")}
          value={fleetSummary ? currency(fleetSummary.totalRevenue) : fleetError ? '—' : '…'}
          accentValue
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-primary/10 bg-secondary/10 overflow-hidden flex flex-col h-auto lg:h-[350px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-primary/10 px-4 sm:px-6 py-4 sm:py-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.fleetperformanc', "Fleet Performance")}</h3>
              <p className="mt-0.5 text-xs text-[#5B7A70]">{t('dashboard:auto.tripsandearning', "Trips and earnings per truck, plus utilization relative to your busiest vehicle.")}</p>
            </div>
            {fleetSummary && (
              <span className="rounded-full border border-accent/20 bg-accent/10 px-3 py-1.5 font-mono-ls text-xs font-semibold text-accent">
                {fleetSummary.avgUtilization}% avg utilization
              </span>
            )}
          </div>

          {/* Mobile Cards: Fleet Performance */}
          <div className="md:hidden divide-y divide-white/5">
            {fleetError ? (
              <div className="bg-danger/5 px-4 py-8 text-center text-xs font-semibold text-danger">⚠️ {fleetError}</div>
            ) : fleetSummary === null ? (
              <div className="px-4 py-10 text-center text-xs text-[#5B7A70]">Loading fleet stats…</div>
            ) : trucks.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-[#5B7A70]">No active trucks this month.</div>
            ) : (
              trucks.map((t) => (
                <div key={t.truckId} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-mono-ls text-sm font-bold text-primary">{t.registrationNumber}</p>
                      {t.driverName && <p className="text-[10px] uppercase tracking-wide text-accent">{t.driverName}</p>}
                    </div>
                    <span className="text-sm font-bold text-primary">{currency(t.revenue)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#5B7A70]">
                    <span>{t.type?.replace('_', ' ')} · {t.trips} trips</span>
                    <span>{t.utilization}% util</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-primary/10">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${t.utilization}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead className="border-b border-primary/10 font-mono-ls text-[11px] uppercase tracking-wider text-[#5B7A70]">
                <tr>
                  <th className="px-6 py-4">{t('dashboard:auto.truck', "Truck")}</th>
                  <th className="px-6 py-4">{t('dashboard:auto.type', "Type")}</th>
                  <th className="px-6 py-4">{t('dashboard:auto.trips', "Trips")}</th>
                  <th className="px-6 py-4">{t('dashboard:auto.revenue', "Revenue")}</th>
                  <th className="px-6 py-4">{t('dashboard:auto.utilization', "Utilization")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {fleetError ? (
                  <tr>
                    <td colSpan="5" className="bg-danger/5 px-6 py-10 text-center text-xs font-semibold text-danger">
                      ⚠️ {fleetError}
                    </td>
                  </tr>
                ) : fleetSummary === null ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
                        <p className="text-xs font-medium text-[#5B7A70]">Loading fleet stats…</p>
                      </div>
                    </td>
                  </tr>
                ) : trucks.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-10 text-center text-sm font-medium text-[#5B7A70]">
                      No active trucks this month.
                    </td>
                  </tr>
                ) : (
                  trucks.map((t) => (
                    <tr key={t.truckId} className="transition hover:bg-secondary/30">
                      <td className="px-6 py-4">
                        <p className="font-mono-ls text-sm font-bold text-primary">{t.registrationNumber}</p>
                        {t.driverName && (
                          <p className="text-[10px] uppercase tracking-wide text-accent">
                            {t.driverName}
                          </p>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm text-primary/80">{t.type?.replace('_', ' ')}</td>
                      <td className="px-6 py-4 text-sm text-primary/80">{t.trips}</td>
                      <td className="px-6 py-4 text-sm text-primary/80">{currency(t.revenue)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-primary/10">
                            <div
                              className="h-full rounded-full bg-accent"
                              style={{ width: `${t.utilization}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-[#5B7A70]">{t.utilization}%</span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <DriverLeaderboard drivers={drivers} />
        </div>
      </div>

      <div className="rounded-xl border border-primary/10 bg-secondary/10 overflow-hidden">
        <div className="flex items-center justify-between border-b border-primary/10 px-6 py-5">
          <div>
            <h3 className="font-display text-lg font-semibold text-primary">{t('dashboard:auto.orderstatustrac', "Order Status Tracking")}</h3>
            <p className="mt-0.5 text-xs text-[#5B7A70]">{t('dashboard:auto.liveupdatesonre', "Live updates on recent client orders and dispatch statuses.")}</p>
          </div>
          {error && (
            <button
              onClick={fetchOverviewOrders}
              className="rounded-lg border border-primary/15 px-3 py-1.5 text-xs text-primary/70 transition hover:border-accent hover:text-primary"
            >{t('dashboard:auto.retryconnection', "Retry Connection")}</button>
          )}
        </div>

        {/* Mobile Cards: Recent Orders */}
        <div className="md:hidden divide-y divide-white/5">
          {isLoading ? (
            <div className="px-4 py-10 text-center text-xs text-[#5B7A70]">Loading recent activity…</div>
          ) : error ? (
            <div className="bg-danger/5 px-4 py-8 text-center text-xs font-semibold text-danger">⚠️ {error}</div>
          ) : recentOrders.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-[#5B7A70]">{t('dashboard:auto.noordersreceive', "No orders received yet.")}</div>
          ) : (
            recentOrders.map((order) => {
              const orderId = order._id || order.id || 'N/A';
              const clientName = order.client?.name || order.client || 'Unknown Client';
              const routeInfo = order.route || `${order.pickup || 'Origin'} to ${order.dropoff || 'Destination'}`;
              const currentStatus = order.status || 'Pending';
              return (
                <div key={orderId} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-primary">
                      {orderId.length > 8 ? `${orderId.substring(0, 8).toUpperCase()}...` : orderId.toUpperCase()}
                    </span>
                    <span className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${getStatusStyle(currentStatus)}`}>
                      {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                    </span>
                  </div>
                  <p className="text-xs text-primary/80">{clientName}</p>
                  <p className="text-xs text-[#5B7A70]">{routeInfo}</p>
                </div>
              );
            })
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-primary/10 font-mono-ls text-[11px] uppercase tracking-wider text-[#5B7A70]">
              <tr>
                <th className="px-6 py-4">{t('dashboard:auto.orderid', "Order ID")}</th>
                <th className="px-6 py-4">{t('dashboard:auto.buyer', "Buyer")}</th>
                <th className="px-6 py-4">{t('dashboard:auto.total', "Total")}</th>
                <th className="px-6 py-4">{t('dashboard:auto.status', "Status")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading ? (
                <tr>
                  <td colSpan="4" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-accent/20 border-t-accent" />
                      <p className="text-xs font-medium text-[#5B7A70]">Loading recent activity…</p>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="4" className="bg-danger/5 px-6 py-10 text-center text-xs font-semibold text-danger">
                    ⚠️ {error}
                  </td>
                </tr>
              ) : recentOrders.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-10 text-center text-sm font-medium text-[#5B7A70]">{t('dashboard:auto.noordersreceive', "No orders received yet.")}</td>
                </tr>
              ) : (
                recentOrders.map((order) => {
                  const orderId = order._id || order.id || 'N/A';
                  const clientName = order.client?.name || order.client || 'Unknown Client';
                  const routeInfo = order.route || `${order.pickup || 'Origin'} to ${order.dropoff || 'Destination'}`;
                  const currentStatus = order.status || 'Pending';

                  return (
                    <tr key={orderId} className="transition hover:bg-secondary/30">
                      <td className="px-6 py-4 text-sm font-semibold text-primary">
                        {orderId.length > 8 ? `${orderId.substring(0, 8).toUpperCase()}...` : orderId.toUpperCase()}
                      </td>
                      <td className="px-6 py-4 text-sm text-primary/80">{clientName}</td>
                      <td className="px-6 py-4 text-sm text-primary/80">{routeInfo}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-[11px] font-bold border ${getStatusStyle(currentStatus)}`}
                        >
                          {currentStatus.charAt(0).toUpperCase() + currentStatus.slice(1)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AgencyOverview;