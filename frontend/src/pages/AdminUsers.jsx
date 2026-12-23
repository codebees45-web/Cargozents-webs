import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import DataTable from '../components/admin/DataTable';
import ListControls from '../components/admin/ListControls';
import Pager from '../components/admin/Pager';
import ConfirmSheet from '../components/admin/ConfirmSheet';
import { StatusChip } from '../components/admin/ReviewDetail';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useServerList from '../hooks/useServerList';
import useDebouncedValue from '../hooks/useDebouncedValue';
import api from '../services/api';
import { timeSince } from '../utils/adminFormat';

const FILTERS = ['all', 'buyer', 'shipper', 'agency', 'driver', 'admin', 'suspended'];
const btn =
  'inline-flex min-h-[44px] items-center rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

/** Everyone with an account. Suspending blocks sign-in until it's lifted. */
export default function AdminUsers() {
  const { t, i18n } = useTranslation('common');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const q = useDebouncedValue(search.trim());
  const list = useServerList(
    '/admin/users',
    {
      role: ['all', 'suspended'].includes(filter) ? undefined : filter,
      suspended: filter === 'suspended' ? 'true' : undefined,
      q: q || undefined,
      sort: sort === 'newest' ? undefined : sort,
    },
    { key: 'users' }
  );
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const closeConfirm = useCallback(() => {
    setConfirm(null);
    setError('');
  }, []);

  const toggleSuspend = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch(`/admin/users/${confirm._id}/suspend`, { isSuspended: !confirm.isSuspended });
      if (filter === 'suspended') list.reload();
      else list.patchRow(confirm._id, data.user);
      closeConfirm();
    } catch (err) {
      setError(err?.response?.data?.message || t('admin.decisionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'name', label: t('admin.colName'), primary: true, render: (u) => u.name || '—' },
    { key: 'contact', label: t('admin.colContact'), render: (u) => [u.phone, u.email].filter(Boolean).join(' · ') || '—' },
    { key: 'role', label: t('admin.colRole'), render: (u) => t(`roles.${u.role}`, { defaultValue: u.role }) },
    { key: 'joined', label: t('admin.colJoined'), render: (u) => timeSince(u.createdAt, i18n.language) },
    { key: 'state', label: t('admin.colStatus'), render: (u) => <StatusChip status={u.isSuspended ? 'suspended' : 'active'} /> },
    {
      key: 'actions',
      label: t('admin.colActions'),
      render: (u) =>
        u.role === 'admin' ? (
          <span className="text-sm text-muted">{t('admin.adminProtected')}</span>
        ) : (
          <span className="flex flex-wrap justify-end gap-2 md:justify-start">
            {u.role === 'driver' && (
              <Link to={`/admin/drivers?tab=drivers&open=driver:${u._id}`} className={btn}>
                {t('admin.openDriver')}
              </Link>
            )}
            <button type="button" onClick={() => setConfirm(u)} className={btn}>
              {u.isSuspended ? t('admin.unsuspend') : t('admin.suspend')}
            </button>
          </span>
        ),
    },
  ];

  return (
    <DashboardLayout title={t('admin.usersTitle')} subtitle={t('admin.usersSubtitle')}>
      <ListControls
        filters={FILTERS.map((f) => ({ value: f, label: t(`admin.userFilter_${f}`) }))}
        filter={filter}
        onFilter={setFilter}
        filterLabel={t('admin.showOnly')}
        search={search}
        onSearch={setSearch}
        searchLabel={t('admin.searchUsers')}
        sorts={[
          { value: 'newest', label: t('admin.sortNewest') },
          { value: 'oldest', label: t('admin.sortOldest') },
          { value: 'name', label: t('admin.sortName') },
        ]}
        sort={sort}
        onSort={setSort}
      />

      <div className="mt-4">
        {list.failed && !list.rows.length ? (
          <ErrorState body={list.failed === 'forbidden' ? t('admin.notAdmin') : undefined} onRetry={list.reload} />
        ) : list.loading ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : list.rows.length === 0 ? (
          <EmptyState icon={Users} title={t(q ? 'admin.noMatchTitle' : 'admin.noUsersTitle')} body={t(q ? 'admin.noMatchBody' : 'admin.noUsersBody')} />
        ) : (
          <>
            <DataTable columns={columns} rows={list.rows} caption={t('admin.usersTitle')} />
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} onPage={list.setPage} />
          </>
        )}
      </div>

      <ConfirmSheet
        open={Boolean(confirm)}
        title={confirm ? t(confirm.isSuspended ? 'admin.unsuspendTitle' : 'admin.suspendTitle', { name: confirm.name }) : ''}
        confirmLabel={confirm?.isSuspended ? t('admin.unsuspend') : t('admin.suspend')}
        onConfirm={toggleSuspend}
        onClose={closeConfirm}
        busy={busy}
        error={error}
      >
        {confirm && t(confirm.isSuspended ? 'admin.unsuspendBody' : 'admin.suspendBody')}
      </ConfirmSheet>
    </DashboardLayout>
  );
}
