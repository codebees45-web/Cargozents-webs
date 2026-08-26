import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import MapView from '../components/common/MapView';
import api from '../services/api';

const StatField = ({ label, value }) => (
  <div className="rounded-xl border border-primary/10 bg-secondary/20 px-5 py-4">
    <p className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{label}</p>
    <p className="mt-1 font-display text-2xl font-bold text-primary">{value}</p>
  </div>
);

const AdminDashboard = () => {
  const { t } = useTranslation(['dashboard', 'common']);
  const [analytics, setAnalytics] = useState(null);
  const [trend, setTrend] = useState(null);
  const [fleetDensity, setFleetDensity] = useState(null);
  const [pendingShipments, setPendingShipments] = useState(null);
  const [pendingDrivers, setPendingDrivers] = useState(null);
  const [openComplaints, setOpenComplaints] = useState(null);
  const [activeVehicles, setActiveVehicles] = useState(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.get('/admin/shipments?status=requested'),
      api.get('/admin/drivers?approved=false'),
      api.get('/complaints'),
      api.get('/admin/vehicles?verified=true'),
      api.get('/admin/analytics/overview'),
      api.get('/admin/analytics/trend?days=14'),
      api.get('/admin/fleet-density')
    ])
      .then(([shipmentsRes, driversRes, complaintsRes, vehiclesRes, analyticsRes, trendRes, densityRes]) => {
        if (cancelled) return;
        setPendingShipments(shipmentsRes.data.shipments || []);
        setPendingDrivers(driversRes.data.drivers || []);
        const complaints = complaintsRes.data.data || [];
        setOpenComplaints(complaints.filter((c) => c.status === 'open').length);
        const vehicles = vehiclesRes.data.vehicles || [];
        setActiveVehicles(vehicles.filter((v) => v.isActive).length);
        setAnalytics(analyticsRes.data.analytics);
        setTrend(trendRes.data.trend);
        setFleetDensity(densityRes.data);
      })
      .catch(() => {
        if (cancelled) return;
        setPendingShipments([]);
        setPendingDrivers([]);
        setOpenComplaints(0);
        setActiveVehicles(0);
        setAnalytics(null);
        setTrend([]);
        setFleetDensity({ trucks: [], shipments: [] });
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <DashboardLayout title={t('dashboard:admin.title')} subtitle={t('dashboard:admin.subtitle')}>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatField label={t('dashboard:admin.totalRevenue')} value={analytics === null ? '—' : `₹${analytics.totalRevenue.toLocaleString()}`} />
        <StatField label={t('dashboard:admin.todaysRevenue')} value={analytics === null ? '—' : `₹${analytics.todaysRevenue.toLocaleString()}`} />
        <StatField label={t('dashboard:admin.activeShipments')} value={analytics === null ? '—' : analytics.activeShipments} />
        <StatField label={t('dashboard:admin.awaitingAssignment')} value={pendingShipments === null ? '—' : pendingShipments.length} />
        <StatField label={t('dashboard:admin.pendingVerifications')} value={analytics === null ? '—' : analytics.pendingVerifications} />
        <StatField label={t('dashboard:admin.openComplaints')} value={openComplaints === null ? '—' : openComplaints} />
        <StatField label={t('dashboard:admin.activeVehicles')} value={activeVehicles === null ? '—' : activeVehicles} />
        <StatField label={t('dashboard:admin.backhaulMatchRate')} value={analytics === null ? '—' : `${analytics.backhaulMatchRate}%`} />
      </div>

      <section className="mt-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:admin.revenueTrend')}</h2>
        </div>
        <div className="h-72 rounded-xl border border-primary/10 bg-secondary/10 p-4">
          {trend ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00E676" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#00E676" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#5B7A70" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#5B7A70" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(val) => `₹${val}`} />
                <CartesianGrid strokeDasharray="3 3" stroke="#5B7A70" opacity={0.2} vertical={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0A110E', border: '1px solid rgba(0,230,118,0.2)', borderRadius: '8px' }}
                  itemStyle={{ color: '#00E676' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#00E676" strokeWidth={2} fillOpacity={1} fill="url(#colorRevenue)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center">
              <TruckLoader fullScreen={false} />
            </div>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:admin.shipmentRequests')}</h2>
          <a href="/admin/shipments" className="text-xs text-primary hover:underline">{t('common:buttons.viewAll')}</a>
        </div>
        <div className="mt-4">
          {pendingShipments === null ? (
            <TruckLoader fullScreen={false} />
          ) : pendingShipments.length === 0 ? (
            <EmptyState title={t('dashboard:admin.nothingWaiting')} body={t('dashboard:admin.shipmentRequestsEmpty')} />
          ) : (
            <ul className="divide-y divide-white/5 rounded-xl border border-primary/10">
              {pendingShipments.map((s) => (
                <li key={s._id} className="flex items-center justify-between px-4 py-3">
                  <span className="font-mono-ls text-xs text-[#5B7A70]">
                    {s.pickup?.city} → {s.drop?.city} · {s.vehicleRequired}
                  </span>
                  <a href="/admin/shipments" className="rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-primary">
                    {t('dashboard:admin.assignDriver')}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:admin.driverVerification')}</h2>
          <a href="/admin/drivers" className="text-xs text-primary hover:underline">{t('common:buttons.viewAll')}</a>
        </div>
        <div className="mt-4">
          {pendingDrivers === null ? (
            <TruckLoader fullScreen={false} />
          ) : pendingDrivers.length === 0 ? (
            <EmptyState title={t('dashboard:admin.noDriversWaiting')} body={t('dashboard:admin.driversEmpty')} />
          ) : (
            <ul className="divide-y divide-white/5 rounded-xl border border-primary/10">
              {pendingDrivers.map((d) => (
                <li key={d._id} className="flex items-center justify-between px-4 py-3">
                  <span className="font-mono-ls text-xs text-[#5B7A70]">{d.name}</span>
                  <a href="/admin/drivers" className="rounded-lg border border-primary/20 px-3 py-1 text-xs text-primary">
                    {t('dashboard:admin.reviewDocuments')}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-primary">{t('dashboard:admin.liveFleetDensity')}</h2>
        </div>
        <div className="h-96 rounded-xl border border-primary/10 bg-secondary/10 overflow-hidden">
          {fleetDensity ? (
            <MapView 
              markers={[
                ...(fleetDensity.trucks || []).map((t, i) => ({ id: `truck-${i}`, lng: t[0], lat: t[1], label: 'Idle Truck' })),
                ...(fleetDensity.shipments || []).map((s, i) => ({ id: `ship-${i}`, lng: s[0], lat: s[1], label: 'Pending Shipment' }))
              ]} 
              height="100%" 
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <TruckLoader fullScreen={false} />
            </div>
          )}
        </div>
      </section>
    </DashboardLayout>
  );
};

export default AdminDashboard;