import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleAlert, Package } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import DataTable from '../components/admin/DataTable';
import ListControls from '../components/admin/ListControls';
import Pager from '../components/admin/Pager';
import StatusBadge from '../components/ui/StatusBadge';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useServerList from '../hooks/useServerList';
import useDebouncedValue from '../hooks/useDebouncedValue';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import { bookerOf, rupees, timeSince } from '../utils/adminFormat';

const VIEWS = ['waiting', 'needsAdmin', 'active', 'delivered', 'cancelled', 'all'];

/** Every shipment and freight booking, waiting-for-a-truck first. */
export default function AdminShipments() {
  const { t, i18n } = useTranslation('common');
  const navigate = useNavigate();
  const typeLabel = useTruckTypeLabel();
  const [params, setParams] = useSearchParams();
  const view = VIEWS.includes(params.get('view')) ? params.get('view') : 'waiting';
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('default');
  const q = useDebouncedValue(search.trim());

  const list = useServerList('/admin/shipments', { view, q: q || undefined, sort: sort === 'default' ? undefined : sort }, { key: 'shipments' });

  const columns = [
    {
      key: 'route',
      label: t('admin.colRoute'),
      primary: true,
      render: (s) => t('admin.route', { from: s.pickup?.city || '—', to: s.drop?.city || '—' }),
    },
    {
      key: 'kind',
      label: t('admin.colKind'),
      render: (s) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          {t(s.source === 'freight' ? 'admin.freightBooking' : s.source === 'order' ? 'admin.productOrder' : 'admin.shipment')}
          {s.needsAdmin && ['requested', 'rejected'].includes(s.status) && (
            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold text-primary">
              <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
              {t('admin.needsYou')}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'load',
      label: t('admin.colLoad'),
      render: (s) => [typeLabel(s.vehicleRequired), s.weight ? `${Number(s.weight).toLocaleString('en-IN')} kg` : '', s.goodsType].filter(Boolean).join(' · '),
    },
    { key: 'booker', label: t('admin.colBooker'), render: (s) => bookerOf(s)?.name || '—' },
    {
      key: 'driver',
      label: t('admin.colDriver'),
      render: (s) => (s.assignedDriver ? `${s.assignedDriver.name}${s.assignedVehicle?.registrationNumber ? ` · ${s.assignedVehicle.registrationNumber}` : ''}` : '—'),
    },
    {
      key: 'price',
      label: t('admin.colPrice'),
      render: (s) => (s.finalPrice || s.estimatedPrice ? rupees(s.finalPrice || s.estimatedPrice) : '—'),
    },
    { key: 'age', label: t('admin.colCreated'), render: (s) => timeSince(s.createdAt, i18n.language) },
    { key: 'status', label: t('admin.colStatus'), render: (s) => <StatusBadge status={s.status} /> },
  ];

  const filters = VIEWS.map((v) => ({ value: v, label: t(`admin.view_${v}`) }));
  const sorts = [
    { value: 'default', label: t(view === 'waiting' || view === 'needsAdmin' ? 'admin.sortQueue' : 'admin.sortNewest') },
    { value: 'oldest', label: t('admin.sortOldest') },
    { value: 'newest', label: t('admin.sortNewest') },
  ];

  return (
    <DashboardLayout title={t('admin.shipmentsTitle')} subtitle={t('admin.shipmentsSubtitle')}>
      <ListControls
        filters={filters}
        filter={view}
        filterLabel={t('admin.showOnly')}
        onFilter={(v) => setParams(v === 'waiting' ? {} : { view: v }, { replace: true })}
        search={search}
        onSearch={setSearch}
        searchLabel={t('admin.searchShipments')}
        sorts={sorts}
        sort={sort}
        onSort={setSort}
      />

      <div className="mt-4">
        {list.failed && !list.rows.length ? (
          <ErrorState body={list.failed === 'forbidden' ? t('admin.notAdmin') : undefined} onRetry={list.reload} />
        ) : list.loading ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : list.rows.length === 0 ? (
          <EmptyState icon={Package} title={t(q ? 'admin.noMatchTitle' : 'admin.noShipmentsTitle')} body={t(q ? 'admin.noMatchBody' : `admin.noShipments_${view}`)} />
        ) : (
          <>
            <DataTable columns={columns} rows={list.rows} caption={t('admin.shipmentsTitle')} onRowClick={(s) => navigate(`/admin/shipments/${s._id}`)} />
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} onPage={list.setPage} />
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
