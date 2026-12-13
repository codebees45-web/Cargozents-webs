import { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import MapView from '../components/common/MapView';
import AnalyticsWidgetCard from '../components/dashboard/AnalyticsWidgetCard';
import RevenueTrendChart from '../components/dashboard/RevenueTrendChart';
import StatusDoughnutChart from '../components/dashboard/StatusDoughnutChart';
import TopShippersBarChart from '../components/dashboard/TopShippersBarChart';
import { LineChart, PieChart, BarChart } from 'lucide-react';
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
  const [shipmentAnalytics, setShipmentAnalytics] = useState(null);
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
      api.get('/admin/fleet-density'),
      api.get('/shipment-analytics/summary')
    ])
      .then(([shipmentsRes, driversRes, complaintsRes, vehiclesRes, analyticsRes, trendRes, densityRes, shipmentAnalyticsRes]) => {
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
        setShipmentAnalytics(shipmentAnalyticsRes.data.data);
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
        <h2 className="font-display text-lg font-semibold text-primary mb-4">{t('dashboard:admin.analyticsOverview', 'Analytics & Insights')}</h2>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          
          <AnalyticsWidgetCard 
            title="Revenue Trend" 
            subtitle="Last 14 days" 
            icon={LineChart} 
            className="lg:col-span-2"
          >
            {trend ? (
              <RevenueTrendChart data={trend} />
            ) : (
              <div className="flex h-full items-center justify-center">
                <TruckLoader fullScreen={false} />
              </div>
            )}
          </AnalyticsWidgetCard>

          <AnalyticsWidgetCard 
            title="Shipment Status" 
            subtitle="All time distribution" 
            icon={PieChart}
          >
            {shipmentAnalytics?.byStatus ? (
              <StatusDoughnutChart data={shipmentAnalytics.byStatus} />
            ) : (
              <div className="flex h-full items-center justify-center">
                <TruckLoader fullScreen={false} />
              </div>
            )}
          </AnalyticsWidgetCard>

          <AnalyticsWidgetCard 
            title="Top Shippers" 
            subtitle="By revenue volume" 
            icon={BarChart} 
            className="lg:col-span-3 h-[300px] sm:h-[350px]"
          >
            {shipmentAnalytics?.topShippers ? (
              <TopShippersBarChart data={shipmentAnalytics.topShippers} />
            ) : (
              <div className="flex h-full items-center justify-center">
                <TruckLoader fullScreen={false} />
              </div>
            )}
          </AnalyticsWidgetCard>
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
                <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span className="font-mono-ls text-xs text-[#5B7A70]">
                    {s.pickup?.city} → {s.drop?.city} · {s.vehicleRequired}
                  </span>
                  <a href="/admin/shipments" className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-primary">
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
                <li key={d._id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <span className="font-mono-ls text-xs text-[#5B7A70]">{d.name}</span>
                  <a href="/admin/drivers" className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-lg border border-primary/20 px-3 py-1 text-xs text-primary">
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
        <div className="h-[55dvh] min-h-[280px] sm:h-80 lg:h-96 rounded-xl border border-primary/10 bg-secondary/10 overflow-hidden">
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