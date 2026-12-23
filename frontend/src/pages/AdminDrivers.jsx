import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Truck, Users } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import DataTable from '../components/admin/DataTable';
import ListControls from '../components/admin/ListControls';
import Pager from '../components/admin/Pager';
import ConfirmSheet from '../components/admin/ConfirmSheet';
import ReviewDetail, { KIND_ICON, StatusChip } from '../components/admin/ReviewDetail';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useServerList from '../hooks/useServerList';
import useDebouncedValue from '../hooks/useDebouncedValue';
import useMediaQuery from '../hooks/useMediaQuery';
import { useTruckTypeLabel } from '../components/agency/TruckCard';
import api from '../services/api';
import { timeSince } from '../utils/adminFormat';

const SECTIONS = ['review', 'drivers', 'trucks'];
const PAGE_SIZE = 25;
const keyOf = (item) => `${item.kind}:${item.id}`;

/** Calls `reload` each time `signal` changes after the first render. */
function useReloadOn(signal, reload) {
  const reloadRef = useRef(reload);
  const seen = useRef(signal);
  useEffect(() => {
    reloadRef.current = reload;
  });
  useEffect(() => {
    if (signal === seen.current) return;
    seen.current = signal;
    reloadRef.current();
  }, [signal]);
}

/** Documents, trucks and driver accounts waiting for a decision, oldest first. */
function useReviewQueue() {
  const [state, setState] = useState({ items: null, failed: false });
  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/review-queue');
      setState({ items: data.items || [], failed: false });
    } catch {
      setState((s) => ({ ...s, failed: true }));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const remove = useCallback((key) => setState((s) => ({ ...s, items: s.items && s.items.filter((i) => keyOf(i) !== key) })), []);
  return { ...state, reload: load, remove };
}

/** Title and one line of detail for a queue item. */
function useItemText() {
  const { t } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  return (item) => {
    if (item.kind === 'document') {
      return {
        title: t(`admin.docType_${item.type}`, { defaultValue: item.type }),
        detail: [item.owner?.name, item.vehicle?.registrationNumber].filter(Boolean).join(' · '),
        search: [item.owner?.name, item.owner?.phone, item.vehicle?.registrationNumber].join(' '),
      };
    }
    if (item.kind === 'truck') {
      return {
        title: item.registrationNumber,
        detail: [t('admin.kind_truck'), typeLabel(item.type), item.agency?.name || item.driver?.name].filter(Boolean).join(' · '),
        search: [item.registrationNumber, item.agency?.name, item.driver?.name, item.driver?.phone, item.agency?.phone].join(' '),
      };
    }
    return {
      title: item.name,
      detail: [t('admin.kind_driver'), item.phone].filter(Boolean).join(' · '),
      search: [item.name, item.phone, item.licenseNumber].join(' '),
    };
  };
}

function ReviewSection({ queue, open, wide, onOpen, onClose, onDecidedElsewhere, setNotice, version }) {
  const { t, i18n } = useTranslation('common');
  const textOf = useItemText();
  const [kind, setKind] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('oldest');
  const [page, setPage] = useState(1);
  const headingRef = useRef(null);
  const focusHeading = useRef(false);

  const items = queue.items || [];
  const q = search.trim().toLowerCase();
  const matching = items.filter((i) => (kind === 'all' || i.kind === kind) && (!q || textOf(i).search.toLowerCase().includes(q)));
  const filtered = sort === 'newest' ? [...matching].reverse() : matching; // the server sends oldest first
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const selectedKey = open || (wide && filtered[0] ? keyOf(filtered[0]) : null);
  const selectedItem = items.find((i) => keyOf(i) === selectedKey) || null;

  // After a decision, move keyboard focus to the next item's heading.
  useEffect(() => {
    if (!focusHeading.current) return;
    focusHeading.current = false;
    headingRef.current?.focus();
  }, [selectedKey]);

  const changeList = (fn) => (value) => {
    fn(value);
    setPage(1);
    if (open && wide) onClose({ replace: true });
  };

  const decided = ({ itemKey, outcome }) => {
    const saved = t(outcome === 'approved' ? 'admin.savedApproved' : 'admin.savedRejected');
    const idx = filtered.findIndex((i) => keyOf(i) === itemKey);
    queue.remove(itemKey);
    queue.reload();
    if (idx === -1) {
      // Opened from a link rather than the list: stay and show its new state.
      setNotice(saved);
      onDecidedElsewhere();
      return;
    }
    const next = filtered[idx + 1] || filtered[idx - 1] || null;
    if (next) {
      setNotice(`${saved} ${t('admin.showingNext', { name: textOf(next).title })}`);
      focusHeading.current = true;
      onOpen(keyOf(next), { replace: true });
    } else {
      setNotice(`${saved} ${t('admin.allReviewed')}`);
      onClose({ replace: true });
    }
  };

  if (queue.failed && !queue.items) return <ErrorState onRetry={queue.reload} />;
  if (!queue.items) return <SkeletonList count={4} label={t('ui.loading')} />;

  const count = (k) => items.filter((i) => i.kind === k).length;
  const filters = [
    { value: 'all', label: t('admin.filterAll'), count: items.length },
    { value: 'document', label: t('admin.filterDocuments'), count: count('document') },
    { value: 'truck', label: t('admin.filterTrucks'), count: count('truck') },
    { value: 'driver', label: t('admin.filterDrivers'), count: count('driver') },
  ];

  return (
    <div className="lg:grid lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:items-start lg:gap-6">
      {(wide || !open) && (
        <section aria-label={t('admin.reviewListLabel')} className="min-w-0">
          <ListControls
            filters={filters}
            filter={kind}
            onFilter={changeList(setKind)}
            filterLabel={t('admin.showOnly')}
            search={search}
            onSearch={changeList(setSearch)}
            searchLabel={t('admin.searchReview')}
            sorts={[
              { value: 'oldest', label: t('admin.sortOldest') },
              { value: 'newest', label: t('admin.sortNewest') },
            ]}
            sort={sort}
            onSort={(value) => {
              setSort(value);
              setPage(1);
            }}
          />
          <div className="mt-4">
            {items.length === 0 ? (
              <EmptyState icon={CircleCheck} title={t('admin.reviewEmptyTitle')} body={t('admin.reviewEmptyBody')} />
            ) : filtered.length === 0 ? (
              <EmptyState title={t('admin.noMatchTitle')} body={t('admin.noMatchBody')} />
            ) : (
              <>
                <ul className="space-y-2">
                  {shown.map((item) => {
                    const key = keyOf(item);
                    const { title, detail } = textOf(item);
                    const Icon = KIND_ICON[item.kind];
                    const selected = key === selectedKey;
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          aria-current={selected ? 'true' : undefined}
                          onClick={() => {
                            setNotice('');
                            onOpen(key, { replace: wide });
                          }}
                          className={`flex min-h-[64px] w-full items-start gap-3 rounded-xl border px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                            selected ? 'border-primary bg-secondary' : 'border-primary/10 bg-background hover:bg-secondary'
                          }`}
                        >
                          <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-primary">{title}</span>
                            {detail && <span className="block truncate text-sm text-muted">{detail}</span>}
                          </span>
                          <span className="shrink-0 text-xs text-muted">{t('admin.sentAgo', { time: timeSince(item.since, i18n.language) })}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <Pager page={current} pages={pages} total={filtered.length} pageSize={PAGE_SIZE} onPage={setPage} />
              </>
            )}
          </div>
        </section>
      )}

      {selectedKey && (wide || open) && (
        <section aria-label={t('admin.reviewDetailLabel')} className="min-w-0">
          <ReviewDetail
            key={selectedKey}
            itemKey={selectedKey}
            queueItem={selectedItem}
            onDecided={decided}
            onBack={wide ? undefined : () => onClose()}
            backLabel={t('admin.backToList')}
            headingRef={headingRef}
            version={version}
          />
        </section>
      )}
    </div>
  );
}

const driverState = (d) => (d.isSuspended ? 'suspended' : d.isApproved ? 'approved' : d.driverProfile?.reviewNote ? 'changesAsked' : 'notApproved');

function DriversSection({ onOpen, refresh }) {
  const { t, i18n } = useTranslation('common');
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const q = useDebouncedValue(search.trim());
  const list = useServerList(
    '/admin/drivers',
    { status: status === 'all' ? undefined : status, q: q || undefined, sort: sort === 'oldest' ? 'oldest' : undefined },
    { key: 'drivers', pageSize: PAGE_SIZE }
  );
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useReloadOn(refresh, list.reload);

  const closeConfirm = useCallback(() => {
    setConfirm(null);
    setError('');
  }, []);

  const toggleSuspend = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch(`/admin/drivers/${confirm._id}/suspend`, { isSuspended: !confirm.isSuspended });
      list.patchRow(confirm._id, data.driver);
      closeConfirm();
    } catch (err) {
      setError(err?.response?.data?.message || t('admin.decisionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const columns = [
    { key: 'name', label: t('admin.colName'), primary: true, render: (d) => d.name },
    { key: 'phone', label: t('admin.colPhone'), render: (d) => d.phone },
    { key: 'state', label: t('admin.colStatus'), render: (d) => <StatusChip status={driverState(d)} /> },
    {
      key: 'rating',
      label: t('admin.colRating'),
      render: (d) =>
        d.driverProfile?.reviewsCount
          ? t('admin.ratingValue', { rating: Number(d.driverProfile.rating || 0).toFixed(1), count: d.driverProfile.reviewsCount })
          : t('admin.noRatingYet'),
    },
    { key: 'joined', label: t('admin.colJoined'), render: (d) => timeSince(d.createdAt, i18n.language) },
    {
      key: 'actions',
      label: t('admin.colActions'),
      render: (d) => (
        <button
          type="button"
          onClick={() => setConfirm(d)}
          className="min-h-[44px] rounded-xl border border-primary/20 px-4 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {d.isSuspended ? t('admin.unsuspend') : t('admin.suspend')}
        </button>
      ),
    },
  ];

  return (
    <>
      <ListControls
        filters={['all', 'pending', 'approved', 'suspended'].map((v) => ({ value: v, label: t(`admin.driverFilter_${v}`) }))}
        filter={status}
        onFilter={setStatus}
        filterLabel={t('admin.showOnly')}
        search={search}
        onSearch={setSearch}
        searchLabel={t('admin.searchDrivers')}
        sorts={[
          { value: 'newest', label: t('admin.sortNewest') },
          { value: 'oldest', label: t('admin.sortOldest') },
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
          <EmptyState icon={Users} title={t(q ? 'admin.noMatchTitle' : 'admin.noDriversTitle')} body={t(q ? 'admin.noMatchBody' : 'admin.noDriversBody')} />
        ) : (
          <>
            <DataTable columns={columns} rows={list.rows} caption={t('admin.section_drivers')} onRowClick={(d) => onOpen(`driver:${d._id}`)} />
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
    </>
  );
}

const truckState = (v) => (v.isVerified ? 'approved' : v.reviewNote ? 'changesAsked' : 'waiting');

function TrucksSection({ onOpen, refresh }) {
  const { t } = useTranslation('common');
  const typeLabel = useTruckTypeLabel();
  const [verified, setVerified] = useState('all');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const q = useDebouncedValue(search.trim());
  const list = useServerList(
    '/admin/vehicles',
    { verified: verified === 'all' ? undefined : String(verified === 'yes'), q: q || undefined, sort: sort === 'oldest' ? 'oldest' : undefined },
    { key: 'vehicles', pageSize: PAGE_SIZE }
  );

  useReloadOn(refresh, list.reload);

  const columns = [
    { key: 'reg', label: t('admin.colRegistration'), primary: true, render: (v) => v.registrationNumber },
    { key: 'type', label: t('admin.colType'), render: (v) => typeLabel(v.type) },
    {
      key: 'capacity',
      label: t('admin.colCapacity'),
      render: (v) => (v.capacityWeight ? t('ui.kg', { kg: Number(v.capacityWeight).toLocaleString('en-IN') }) : '—'),
    },
    { key: 'agency', label: t('admin.colAgency'), render: (v) => v.agency?.name || '—' },
    { key: 'driver', label: t('admin.colDriver'), render: (v) => v.driver?.name || t('admin.noDriverYet') },
    { key: 'state', label: t('admin.colStatus'), render: (v) => <StatusChip status={truckState(v)} /> },
  ];

  return (
    <>
      <ListControls
        filters={['all', 'no', 'yes'].map((v) => ({ value: v, label: t(`admin.truckFilter_${v}`) }))}
        filter={verified}
        onFilter={setVerified}
        filterLabel={t('admin.showOnly')}
        search={search}
        onSearch={setSearch}
        searchLabel={t('admin.searchTrucks')}
        sorts={[
          { value: 'newest', label: t('admin.sortNewest') },
          { value: 'oldest', label: t('admin.sortOldest') },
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
          <EmptyState icon={Truck} title={t(q ? 'admin.noMatchTitle' : 'admin.noTrucksTitle')} body={t(q ? 'admin.noMatchBody' : 'admin.noTrucksBody')} />
        ) : (
          <>
            <DataTable columns={columns} rows={list.rows} caption={t('admin.section_trucks')} onRowClick={(v) => onOpen(`truck:${v._id}`)} />
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} onPage={list.setPage} />
          </>
        )}
      </div>
    </>
  );
}

/**
 * Drivers & documents. Review is a queue: the file sits beside Approve and
 * Reject, a rejection needs a reason, and the next item opens by itself.
 * Drivers and Trucks are the full lists.
 */
export default function AdminDrivers() {
  const { t } = useTranslation('common');
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const wide = useMediaQuery('(min-width: 1024px)');
  const section = SECTIONS.includes(params.get('tab')) ? params.get('tab') : 'review';
  const open = params.get('open');
  const queue = useReviewQueue();
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);

  const withParams = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v == null ? next.delete(k) : next.set(k, v)));
    return next;
  };
  // Opening pushes a history entry, so the phone's back button returns to the list.
  const openItem = (key, { replace = false } = {}) => {
    setParams(withParams({ open: key }), replace ? { replace: true, state: location.state } : { state: { opened: true } });
    if (!replace) window.scrollTo({ top: 0 });
  };
  const closeItem = ({ replace = false } = {}) => {
    if (!replace && location.state?.opened) navigate(-1);
    else setParams(withParams({ open: null }), { replace: true });
  };
  const bump = () => setVersion((v) => v + 1);

  const detailOnly = section !== 'review' && open;

  return (
    <DashboardLayout title={t('admin.driversTitle')} subtitle={t('admin.driversSubtitle')}>
      {!(open && !wide) && (
        <nav aria-label={t('admin.sections')} className="mb-5 flex gap-1 rounded-2xl border border-primary/10 bg-secondary p-1">
          {SECTIONS.map((s) => (
            <Link
              key={s}
              to={{ search: s === 'review' ? '' : `?tab=${s}` }}
              replace
              onClick={() => setNotice('')}
              aria-current={section === s ? 'page' : undefined}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-primary transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                section === s ? 'bg-background shadow-sm' : 'hover:bg-background/60'
              }`}
            >
              {t(`admin.section_${s}`)}
              {s === 'review' && queue.items && queue.items.length > 0 && (
                <span className="rounded-full bg-primary px-2 text-xs text-background">{queue.items.length}</span>
              )}
            </Link>
          ))}
        </nav>
      )}

      <div role="status" aria-live="polite" className={notice ? 'mb-4 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-primary' : 'sr-only'}>
        {notice && <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {notice}
      </div>

      {section === 'review' && (
        <ReviewSection
          queue={queue}
          open={open}
          wide={wide}
          onOpen={openItem}
          onClose={closeItem}
          onDecidedElsewhere={bump}
          setNotice={setNotice}
          version={version}
        />
      )}

      {detailOnly && (
        <ReviewDetail
          key={open}
          itemKey={open}
          queueItem={queue.items?.find((i) => keyOf(i) === open) || null}
          onDecided={({ outcome }) => {
            setNotice(t(outcome === 'approved' ? 'admin.savedApproved' : 'admin.savedRejected'));
            queue.reload();
            bump();
          }}
          onBack={() => {
            setNotice('');
            closeItem();
          }}
          backLabel={t(section === 'drivers' ? 'admin.backToDrivers' : 'admin.backToTrucks')}
          version={version}
        />
      )}

      {/* Lists stay mounted behind an open item so filters and page survive. */}
      {section === 'drivers' && (
        <div hidden={Boolean(open)}>
          <DriversSection onOpen={(key) => openItem(key)} refresh={version} />
        </div>
      )}
      {section === 'trucks' && (
        <div hidden={Boolean(open)}>
          <TrucksSection onOpen={(key) => openItem(key)} refresh={version} />
        </div>
      )}
    </DashboardLayout>
  );
}
