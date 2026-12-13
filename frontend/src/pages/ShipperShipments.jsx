import { useTranslation } from 'react-i18next';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/common/DashboardLayout';
import TruckLoader from '../components/common/TruckLoader';
import EmptyState from '../components/common/EmptyState';
import ReviewModal from '../components/common/ReviewModal';
import ChatPanel from '../components/chat/ChatPanel';
import api from '../services/api';
import { reviewShipmentDriver } from '../services/reviewService';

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
  { value: 'all', label: 'All' },
  { value: 'requested', label: 'Requested' },
  { value: 'active', label: 'Active' },
  { value: 'delivered', label: 'Delivered' },
];

const isActiveStatus = (status) => ['assigned', 'accepted', 'picked_up', 'in_transit'].includes(status);

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'price_asc', label: 'Price: low to high' },
];

const toCsv = (rows) => {
  if (!rows?.length) return '';
  const headers = ['Pickup City', 'Drop City', 'Vehicle', 'Driver', 'Price', 'Scheduled Date', 'Status'];
  const lines = rows.map((s) =>
    [
      s.pickup?.city || '',
      s.drop?.city || '',
      s.vehicleRequired || '',
      s.assignedDriver?.name || '',
      s.finalPrice || s.estimatedPrice || '',
      s.scheduledDate || '',
      s.status || '',
    ]
      .map((val) => `"${String(val).replace(/"/g, '""')}"`)
      .join(',')
  );
  return [headers.join(','), ...lines].join('\n');
};

const downloadCsv = (csv, filename) => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const ShipperShipments = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const navigate = useNavigate();
  const [shipments, setShipments] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [reviewTarget, setReviewTarget] = useState(null);
  const [activeChat, setActiveChat] = useState(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const markReviewed = (shipmentId) => {
    setShipments((prev) => prev.map((s) => (s._id === shipmentId ? { ...s, hasReview: true } : s)));
  };

  const handleDownloadInvoice = async (shipmentId) => {
    try {
      const response = await api.get(`/shipments/${shipmentId}/invoice`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${shipmentId.slice(-8)}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Download failed', err);
      alert('Could not download invoice. Please try again.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get('/shipments/mine')
      .then(({ data }) => {
        if (!cancelled) setShipments(data.shipments || []);
      })
      .catch(() => {
        if (!cancelled) setError('Could not load your shipments right now.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(() => {
    if (!shipments) return [];
    let result = filter === 'all' ? shipments : filter === 'active' ? shipments.filter((s) => isActiveStatus(s.status)) : shipments.filter((s) => s.status === filter);

    const q = search.trim().toLowerCase();
    if (q) {
      result = result.filter((s) =>
        [s.pickup?.city, s.drop?.city, s.assignedDriver?.name, s.status]
          .filter(Boolean)
          .some((field) => String(field).toLowerCase().includes(q))
      );
    }

    const sorted = [...result];
    if (sortBy === 'newest') sorted.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else if (sortBy === 'oldest') sorted.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    else if (sortBy === 'price_desc') sorted.sort((a, b) => (b.finalPrice || b.estimatedPrice || 0) - (a.finalPrice || a.estimatedPrice || 0));
    else if (sortBy === 'price_asc') sorted.sort((a, b) => (a.finalPrice || a.estimatedPrice || 0) - (b.finalPrice || b.estimatedPrice || 0));
    return sorted;
  }, [shipments, filter, search, sortBy]);

  const handleExport = () => {
    const csv = toCsv(filtered);
    if (!csv) return;
    downloadCsv(csv, `shipments-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <DashboardLayout title={t('dashboard:auto.shipments', "Shipments")} subtitle={t('dashboard:auto.everythingyouve', "Everything you've posted, from request to delivery.")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => setFilter(f.value)}
              className={`rounded-full border px-4 py-1.5 font-mono-ls text-[11px] tracking-wide transition ${
                filter === f.value
                  ? 'border-primary bg-primary text-white'
                  : 'border-primary/15 text-[#5B7A70] hover:border-primary/40'
              }`}
            >
              {f.label.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('dashboard:auto.searchroutedriv', "Search route, driver, status…")}
            className="rounded-lg border border-primary/15 bg-transparent px-3 py-1.5 text-xs text-primary placeholder:text-[#5B7A70] focus:border-accent focus:outline-none"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 bg-transparent px-3 py-1.5 text-base sm:text-xs text-primary focus:border-accent focus:outline-none"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-background text-primary">
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExport}
            disabled={!filtered.length}
            className="min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 px-3 py-1.5 text-xs font-medium text-primary/70 transition hover:border-primary/40 hover:text-primary disabled:opacity-40"
          >{t('dashboard:auto.exportcsv', "Export CSV")}</button>
          <button
            type="button"
            onClick={() => navigate('/shipper/post-shipment')}
            className="min-h-[44px] sm:min-h-0 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-primary transition hover:shadow-glow"
          >
            + Post a shipment
          </button>
        </div>
      </div>

      <div className="mt-6">
        {shipments === null ? (
          <TruckLoader fullScreen={false} />
        ) : error ? (
          <p className="text-sm text-danger">{error}</p>
        ) : filtered.length === 0 ? (
          shipments.length > 0 ? (
            <p className="text-sm text-[#5B7A70]">{t('dashboard:auto.noshipmentsmatc', "No shipments match your search or filter.")}</p>
          ) : (
          <EmptyState
            title={t('dashboard:auto.nothinghereyet', "Nothing here yet")}
            body={t('dashboard:auto.shipmentsmatchi', "Shipments matching this filter will show up here once you post one.")}
            actionLabel="Post a shipment"
            onAction={() => navigate('/shipper/post-shipment')}
          />
          )
        ) : (
          <div className="space-y-4">
            {/* Mobile Stacked Cards */}
            <div className="md:hidden space-y-3">
              {filtered.map((s) => (
                <div key={s._id} className="rounded-xl border border-primary/10 bg-secondary/10 p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-primary break-words">{s.pickup?.city} → {s.drop?.city}</p>
                      <p className="text-xs text-[#5B7A70] mt-0.5">
                        {s.vehicleRequired?.replace('_', ' ')} · {s.scheduledDate ? new Date(s.scheduledDate).toLocaleDateString() : '—'}
                      </p>
                    </div>
                    <span className={`shrink-0 font-mono-ls text-[10px] font-bold ${STATUS_STYLES[s.status] || 'text-[#5B7A70]'}`}>
                      {s.status?.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B7A70]">
                    <span>Driver: {s.assignedDriver?.name || '—'}</span>
                    <span className="font-bold text-sm text-primary">₹{s.finalPrice || s.estimatedPrice}</span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {s.isPrebooking && (
                      <span className="rounded-full bg-warning/10 px-2.5 py-1 text-[10px] font-semibold text-warning">{t('dashboard:auto.prebooked', "PRE-BOOKED")}</span>
                    )}
                    {isActiveStatus(s.status) && (
                      <button
                        onClick={() => navigate(`/shipper/shipments/${s._id}/track`)}
                        className="min-h-[44px] flex-1 rounded-lg border border-primary/15 px-3 py-2 text-xs font-semibold text-primary transition hover:border-primary/40"
                      >{t('dashboard:auto.track', "Track")}</button>
                    )}
                    {s.assignedDriver && s.status !== 'delivered' && (
                      <button
                        onClick={() => setActiveChat(s._id)}
                        className="min-h-[44px] flex-1 rounded-lg border border-primary/15 px-3 py-2 text-xs font-bold text-primary transition hover:border-primary/40"
                      >💬 Chat</button>
                    )}
                    {s.status === 'delivered' && (
                      <>
                        {s.hasReview ? (
                          <span className="self-center font-mono-ls text-[11px] text-success">{t('dashboard:auto.rated', "RATED")}</span>
                        ) : (
                          <button
                            onClick={() => setReviewTarget(s)}
                            className="min-h-[44px] flex-1 rounded-lg border border-primary/15 px-3 py-2 text-xs font-semibold text-primary transition hover:border-primary/40"
                          >{t('dashboard:auto.ratedriver', "Rate driver")}</button>
                        )}
                        <button
                          onClick={() => handleDownloadInvoice(s._id)}
                          className="min-h-[44px] flex-1 rounded-lg border border-accent/30 px-3 py-2 text-xs font-semibold text-accent"
                        >📄 Invoice</button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto rounded-xl border border-primary/10">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-primary/10 bg-secondary/20 font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.route', "ROUTE")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.vehicle', "VEHICLE")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.driver', "DRIVER")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.price', "PRICE")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.scheduled', "SCHEDULED")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.status', "STATUS")}</th>
                  <th className="px-4 py-3 font-medium">{t('dashboard:auto.rating', "RATING")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-primary/5">
                {filtered.map((s) => (
                  <tr key={s._id} className="hover:bg-secondary/10">
                    <td className="px-4 py-3 text-primary">
                      {s.pickup?.city} → {s.drop?.city}
                    </td>
                    <td className="px-4 py-3 text-[#5B7A70]">{s.vehicleRequired?.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-[#5B7A70]">{s.assignedDriver?.name || '—'}</td>
                    <td className="px-4 py-3 text-[#5B7A70]">₹{s.finalPrice || s.estimatedPrice}</td>
                    <td className="px-4 py-3 text-[#5B7A70]">{s.scheduledDate ? new Date(s.scheduledDate).toLocaleDateString() : '—'}</td>
                    <td className={`px-4 py-3 font-mono-ls text-xs ${STATUS_STYLES[s.status] || 'text-[#5B7A70]'}`}>
                      <div className="flex items-center gap-2">
                        <span>{s.status?.replace('_', ' ').toUpperCase()}</span>
                        {s.isPrebooking && (
                          <span className="rounded-full bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">{t('dashboard:auto.prebooked', "PRE-BOOKED")}</span>
                        )}
                        {isActiveStatus(s.status) && (
                          <button
                            onClick={() => navigate(`/shipper/shipments/${s._id}/track`)}
                            className="rounded-full border border-primary/15 px-2 py-0.5 text-[10px] font-semibold text-primary transition hover:border-primary/40"
                          >{t('dashboard:auto.track', "Track")}</button>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {s.status !== 'delivered' ? (
                        <span className="text-xs text-[#5B7A70]">—</span>
                      ) : (
                        <div className="flex flex-col gap-1 items-start">
                          {s.hasReview ? (
                            <span className="font-mono-ls text-[11px] text-success">{t('dashboard:auto.rated', "RATED")}</span>
                          ) : (
                            <button
                              onClick={() => setReviewTarget(s)}
                              className="rounded-full border border-primary/15 px-3 py-1 text-[11px] font-semibold text-primary transition hover:border-primary/40"
                            >{t('dashboard:auto.ratedriver', "Rate driver")}</button>
                          )}
                          <button
                            onClick={() => handleDownloadInvoice(s._id)}
                            className="text-[10px] text-accent underline mt-1 whitespace-nowrap"
                          >
                            📄 Invoice
                          </button>
                        </div>
                      )}
                      
                      {s.assignedDriver && s.status !== 'delivered' && (
                        <button
                          onClick={() => setActiveChat(s._id)}
                          className="min-h-[36px] sm:min-h-0 rounded border border-primary/15 px-3 py-1 text-xs font-medium text-primary transition hover:border-primary/40"
                        >
                          💬 Chat with Driver
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        )}
      </div>

      {reviewTarget && (
        <ReviewModal
          title={`Rate ${reviewTarget.assignedDriver?.name || 'your driver'}`}
          subtitle={`For the ${reviewTarget.pickup?.city} → ${reviewTarget.drop?.city} delivery`}
          onSubmit={async (rating, comment) => {
            await reviewShipmentDriver(reviewTarget._id, rating, comment);
            markReviewed(reviewTarget._id);
          }}
          onClose={() => setReviewTarget(null)}
        />
      )}

      {activeChat && (
        <ChatPanel 
          shipmentId={activeChat} 
          onClose={() => setActiveChat(null)} 
        />
      )}
    </DashboardLayout>
  );
};

export default ShipperShipments;