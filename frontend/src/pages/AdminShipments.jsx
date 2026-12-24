import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import MatchesPanel from '../components/common/MatchesPanel';
import ChatPanel from '../components/chat/ChatPanel';
import AdvancedDataGrid from '../components/common/AdvancedDataGrid';
import api from '../services/api';

const STATUS_STYLES = {
  requested: 'text-[#5B7A70]',
  assigned: 'text-warning',
  accepted: 'text-warning',
  picked_up: 'text-primary',
  in_transit: 'text-primary',
  delivered: 'text-success',
  rejected: 'text-danger',
};

const FILTERS = [
  { value: 'requested', label: 'Awaiting assignment' },
  { value: 'active', label: 'Active' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'all', label: 'All' },
];

const isActiveStatus = (status) => ['assigned', 'accepted', 'picked_up', 'in_transit'].includes(status);

const AdminShipments = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const [shipments, setShipments] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('requested');
  const [expandedId, setExpandedId] = useState(null); // Which shipment's match panel is open
  const [chatShipmentId, setChatShipmentId] = useState(null);
  const [search, setSearch] = useState('');

  const loadShipments = () => {
    setShipments(null);
    setError('');
    api
      .get('/admin/shipments')
      .then(({ data }) => setShipments(data.shipments || []))
      .catch((err) => {
        setShipments([]);
        const status = err?.response?.status;
        if (status === 403) {
          setError('Your current session is not authorized as an admin. Log in with an admin account (or use separate browser profiles for multiple roles).');
        } else if (status === 429) {
          setError('Too many requests right now. Please wait a moment and click Retry.');
        } else {
          setError(err?.response?.data?.message || 'Could not load shipments right now.');
        }
      });
  };

  useEffect(loadShipments, []);

  const columns = useMemo(() => [
    {
      key: 'route',
      label: t('dashboard:auto.route', 'Route'),
      sortable: true,
      sortValue: (s) => s.pickup?.city || '',
      render: (s) => (
        <div>
          <p className="font-semibold">{s.pickup?.city || 'Unknown'} → {s.drop?.city || 'Unknown'}</p>
        </div>
      )
    },
    {
      key: 'details',
      label: t('dashboard:auto.details', 'Details'),
      sortable: true,
      sortValue: (s) => s.goodsType || '',
      render: (s) => (
        <p className="text-xs text-[#5B7A70]">
          {s.goodsType} · {s.weight}kg · {s.vehicleRequired?.replace('_', ' ')}
        </p>
      )
    },
    {
      key: 'shipper',
      label: t('dashboard:auto.shipper', 'Shipper'),
      sortable: true,
      sortValue: (s) => s.shipper?.name || '',
      render: (s) => s.shipper?.name || '-'
    },
    {
      key: 'driver',
      label: t('dashboard:auto.driver', 'Driver'),
      sortable: true,
      sortValue: (s) => s.assignedDriver?.name || '',
      render: (s) => s.assignedDriver?.name || '-'
    },
    {
      key: 'status',
      label: t('dashboard:auto.status', 'Status'),
      sortable: true,
      render: (s) => (
        <span className={`font-mono-ls text-[10px] uppercase tracking-wider ${STATUS_STYLES[s.status] || 'text-[#5B7A70]'}`}>
          {s.status?.replace('_', ' ')}
        </span>
      )
    },
    {
      key: 'actions',
      label: '',
      sortable: false,
      render: (s) => (
        <div className="flex items-center justify-end gap-2">
          {s.status !== 'requested' && s.status !== 'rejected' && s.status !== 'cancelled' && (
            <button
              onClick={(e) => { e.stopPropagation(); setChatShipmentId(s._id); }}
              className="min-h-[40px] sm:min-h-0 rounded-lg border border-primary/20 px-2.5 py-1 text-xs text-primary transition hover:border-primary/40"
            >
              💬 Chat
            </button>
          )}
          {s.status === 'requested' && (
            <button
              onClick={(e) => { e.stopPropagation(); setExpandedId(expandedId === s._id ? null : s._id); }}
              className="min-h-[40px] sm:min-h-0 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-primary transition hover:shadow-glow"
            >
              {expandedId === s._id ? 'Hide matches' : 'Find matches'}
            </button>
          )}
        </div>
      )
    }
  ], [t, expandedId]);

  const filtered = useMemo(() => {
    if (!shipments) return [];
    let list = shipments;
    if (filter === 'active') list = list.filter((s) => isActiveStatus(s.status));
    else if (filter !== 'all') list = list.filter((s) => s.status === filter);

    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (s) =>
          s.shipper?.name?.toLowerCase().includes(q) ||
          s.pickup?.city?.toLowerCase().includes(q) ||
          s.drop?.city?.toLowerCase().includes(q) ||
          s.assignedDriver?.name?.toLowerCase().includes(q) ||
          s.goodsType?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [shipments, filter, search]);

  const handleAssigned = (updatedShipment) => {
    setShipments((prev) => prev.map((s) => (s._id === updatedShipment._id ? { ...s, ...updatedShipment } : s)));
    setExpandedId(null);
  };

  return (
    <DashboardLayout title={t('dashboard:auto.shipmentrequest', "Shipment requests")} subtitle={t('dashboard:auto.matchpostedship', "Match posted shipments to a nearby verified truck.")}>
      {/* Pre-Booking Banner */}
      <a
        href="/admin/prebookings"
        className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-warning/20 bg-warning/5 px-4 sm:px-5 py-3 transition hover:border-warning/40"
      >
        <div className="flex items-center gap-3">
          <span className="text-lg"></span>
          <div>
            <p className="text-sm font-semibold text-primary">{t('dashboard:auto.aiprebookingava', "AI Pre-Booking Available")}</p>
            <p className="text-xs text-[#5B7A70]">
              Trucks currently in transit may be pre-assigned to new shipments finishing nearby. View matches →
            </p>
          </div>
        </div>
        <span className="rounded-lg bg-warning px-3 py-1.5 text-xs font-bold text-[#0A261D]">{t('dashboard:auto.viewprebookings', "View Pre-Bookings")}</span>
      </a>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full border px-4 py-1.5 font-mono-ls text-[11px] tracking-wide transition ${
                filter === f.value ? 'border-primary bg-primary text-white' : 'border-primary/15 text-[#5B7A70] hover:border-primary/40'
              }`}
            >
              {f.label.toUpperCase()}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('dashboard:auto.searchshipperci', "Search shipper, city, driver, goods…")}
          className="w-full sm:w-72 min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 bg-secondary/40 px-3 py-2 text-base sm:text-sm text-primary outline-none focus:border-primary/60"
        />
      </div>

      <div className="mt-6">
        {shipments === null ? (
          <TruckLoader fullScreen={false} />
        ) : error ? (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-danger">{error}</p>
            <button
              type="button"
              onClick={loadShipments}
              className="rounded-lg border border-primary/20 px-3 py-1 text-xs font-medium text-primary hover:bg-primary/5 transition"
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t('dashboard:auto.nothinghere', "Nothing here")}
            body={search ? 'No shipments match your search.' : 'Shipments matching this filter will show up here.'}
          />
        ) : (
          <div className="space-y-3">
            <AdvancedDataGrid 
              columns={columns} 
              data={filtered} 
              emptyMessage={search ? 'No shipments match your search.' : 'Shipments matching this filter will show up here.'}
            />
            
            {expandedId && (
              <div className="mt-4 rounded-xl border border-accent/20 bg-accent/5 p-4">
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-accent">Finding matches...</h4>
                  <button onClick={() => setExpandedId(null)} className="text-xs text-[#5B7A70] hover:text-primary">Close</button>
                </div>
                <MatchesPanel shipmentId={expandedId} onAssigned={handleAssigned} />
              </div>
            )}
          </div>
        )}
      </div>

      {chatShipmentId && (
        <ChatPanel 
          shipmentId={chatShipmentId} 
          onClose={() => setChatShipmentId(null)} 
        />
      )}
    </DashboardLayout>
  );
};

export default AdminShipments;