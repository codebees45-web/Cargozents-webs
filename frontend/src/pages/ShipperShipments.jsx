import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Search, Truck } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import StickyActionBar from '../components/ui/StickyActionBar';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import ShipmentListItem, { ACTIVE_SHIPMENT } from '../components/shipper/ShipmentListItem';
import api from '../services/api';
import useVisiblePolling from '../hooks/useVisiblePolling';
import { toCsv, downloadCsv } from '../utils/csv';

const POLL_MS = 60000;
const FILTERS = [
  { value: 'active', labelKey: 'shipper.filterActive', test: (s) => ACTIVE_SHIPMENT.includes(s.status) },
  { value: 'requested', labelKey: 'shipper.filterLooking', test: (s) => s.status === 'requested' },
  { value: 'delivered', labelKey: 'shipper.filterDelivered', test: (s) => s.status === 'delivered' },
  { value: 'all', labelKey: 'shipper.filterAll', test: () => true },
];

/** Everything the shipper has posted, newest first. */
export default function ShipperShipments() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [shipments, setShipments] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const loaded = useRef(false);

  const filter = FILTERS.find((f) => f.value === params.get('status')) || FILTERS[3];
  const setFilter = (value) =>
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        p.set('status', value);
        return p;
      },
      { replace: true }
    );

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/shipments/mine');
      setShipments(data.shipments || []);
      loaded.current = true;
      setFailed(false);
    } catch {
      if (!loaded.current) setFailed(true);
    }
  }, []);

  useVisiblePolling(load, POLL_MS);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.value, (shipments || []).filter(f.test).length])),
    [shipments]
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (shipments || [])
      .filter(filter.test)
      .filter((s) => !q || [s.pickup?.city, s.drop?.city, s.goodsType, s.assignedDriver?.name].some((v) => v && String(v).toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [shipments, filter, query]);

  const exportCsv = () => {
    const csv = toCsv(
      ['Pickup city', 'Drop city', 'Goods', 'Weight (kg)', 'Truck', 'Driver', 'Price (INR)', 'Pickup date', 'Status'],
      visible.map((s) => [
        s.pickup?.city,
        s.drop?.city,
        s.goodsType,
        s.weight,
        s.vehicleRequired,
        s.assignedDriver?.name,
        s.finalPrice || s.estimatedPrice,
        s.scheduledDate ? String(s.scheduledDate).slice(0, 10) : '',
        s.status,
      ])
    );
    downloadCsv(csv, `shipments-${new Date().toISOString().slice(0, 10)}.csv`);
  };

  return (
    <DashboardLayout title={t('shipper.shipmentsTitle')} subtitle={t('shipper.shipmentsSubtitle')}>
      <div className="mx-auto max-w-2xl">
        {shipments === null && !failed ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : failed ? (
          <ErrorState onRetry={load} />
        ) : shipments.length === 0 ? (
          <EmptyState icon={Truck} title={t('shipper.noShipmentsTitle')} body={t('shipper.noShipmentsBody')} />
        ) : (
          <>
            <div role="group" aria-label={t('shipper.filterLabel')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {FILTERS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={filter.value === f.value}
                  onClick={() => setFilter(f.value)}
                  className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    filter.value === f.value ? 'border-primary bg-primary text-background' : 'border-primary/15 text-primary hover:border-primary/40'
                  }`}
                >
                  {t(f.labelKey)} ({counts[f.value]})
                </button>
              ))}
            </div>

            <div className="mt-4 flex gap-2">
              <label htmlFor="shipment-search" className="sr-only">
                {t('shipper.searchShipments')}
              </label>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
                <input
                  id="shipment-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t('shipper.searchShipments')}
                  className="min-h-[48px] w-full rounded-xl border border-primary/15 bg-background pl-10 pr-4 text-base text-primary outline-none placeholder:text-muted focus:border-primary"
                />
              </div>
              <button
                type="button"
                onClick={exportCsv}
                disabled={!visible.length}
                className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-2 rounded-xl border border-primary/15 px-3 text-sm font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Download className="h-5 w-5" aria-hidden="true" />
                <span className="hidden sm:inline">{t('shipper.exportCsv')}</span>
                <span className="sr-only sm:hidden">{t('shipper.exportCsv')}</span>
              </button>
            </div>

            {visible.length === 0 ? (
              <p className="mt-6 text-sm text-muted">{t('shipper.noMatch')}</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {visible.map((s) => (
                  <li key={s._id}>
                    <ShipmentListItem shipment={s} highlight={ACTIVE_SHIPMENT.includes(s.status)} />
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      <StickyActionBar keepTabs primary={{ label: t('shipper.postShipment'), onClick: () => navigate('/shipper/post-shipment') }} />
    </DashboardLayout>
  );
}
