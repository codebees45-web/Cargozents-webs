import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CircleCheck, Loader2, MessageSquareWarning } from 'lucide-react';
import { getAllComplaints, updateComplaint } from '../../services/complaintService';
import EmptyState from '../common/EmptyState';
import BottomSheet from '../ui/BottomSheet';
import StatusBadge from '../ui/StatusBadge';
import { SkeletonList } from '../ui/Skeleton';
import { ErrorState } from '../ui/ScreenStates';
import DataTable from '../admin/DataTable';
import ListControls from '../admin/ListControls';
import Pager from '../admin/Pager';
import { dateTime, timeSince } from '../../utils/adminFormat';

const VIEWS = ['open', 'resolved', 'rejected', 'all'];
const OPEN = ['open', 'in_progress'];
const STATUSES = ['open', 'in_progress', 'resolved', 'rejected'];
const PAGE_SIZE = 25;
const inView = (c, view) => (view === 'all' ? true : view === 'open' ? OPEN.includes(c.status) : c.status === view);

/** Read a complaint, reply to the person and set where it stands. Nothing saves until Save. */
function ComplaintSheet({ complaint, onClose, onSaved }) {
  const { t, i18n } = useTranslation('common');
  const id = useId();
  const [status, setStatus] = useState(complaint?.status || 'open');
  const [reply, setReply] = useState(complaint?.adminResponse || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!complaint) return <BottomSheet open={false} onClose={onClose} title="" />;

  const changed = status !== complaint.status || reply.trim() !== (complaint.adminResponse || '');
  const from = complaint.user ? `${complaint.user.name} · ${t(`roles.${complaint.user.role}`, { defaultValue: complaint.user.role || '' })}` : t('admin.unknownUser');
  const s = complaint.shipment;

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const saved = await updateComplaint(complaint._id, { status, adminResponse: reply.trim() });
      onSaved({ ...complaint, status: saved.status, adminResponse: saved.adminResponse });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || t('admin.decisionFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet
      open
      onClose={onClose}
      title={complaint.subject}
      footer={
        <div className="flex flex-col-reverse gap-2 pb-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            {t('admin.cancel')}
          </button>
          <button
            type="button"
            onClick={save}
            disabled={busy || !changed}
            aria-busy={busy || undefined}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-navy transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {t('admin.save')}
          </button>
        </div>
      }
    >
      <p className="text-sm text-muted">
        {from}
        {complaint.user?.phone && (
          <>
            {' · '}
            <a href={`tel:${complaint.user.phone}`} className="font-semibold text-primary underline underline-offset-4">
              {complaint.user.phone}
            </a>
          </>
        )}
        {' · '}
        {dateTime(complaint.createdAt, i18n.language)}
      </p>
      <p className="mt-3 whitespace-pre-wrap break-words text-base text-primary">{complaint.description}</p>

      {s && (
        <p className="mt-3 text-sm text-primary">
          {t('admin.aboutShipment')}{' '}
          <Link to={`/admin/shipments/${s._id}`} className="font-semibold underline underline-offset-4">
            {t('admin.route', { from: s.pickup?.city || '—', to: s.drop?.city || '—' })}
          </Link>
        </p>
      )}
      {complaint.order && <p className="mt-3 text-sm text-primary">{t('admin.aboutOrder', { id: complaint.order.orderId || complaint.order._id })}</p>}

      <div className="mt-5">
        <label htmlFor={`${id}-status`} className="block text-sm font-semibold text-primary">
          {t('admin.complaintStatus')}
        </label>
        <select
          id={`${id}-status`}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="mt-2 min-h-[48px] w-full rounded-xl border border-primary/15 bg-background px-3 text-base text-primary outline-none focus:border-primary"
        >
          {STATUSES.map((v) => (
            <option key={v} value={v}>
              {t(`admin.complaint_${v}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-4">
        <label htmlFor={`${id}-reply`} className="block text-sm font-semibold text-primary">
          {t('admin.replyLabel')}
        </label>
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {t('admin.replyHint')}
        </p>
        <textarea
          id={`${id}-reply`}
          rows={4}
          maxLength={2000}
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          aria-describedby={`${id}-hint`}
          className="mt-2 w-full rounded-xl border border-primary/15 bg-background px-4 py-3 text-base text-primary outline-none focus:border-primary"
        />
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </BottomSheet>
  );
}

/** Complaints from every role: open ones first, oldest first. */
export default function AdminComplaintsPanel() {
  const { t, i18n } = useTranslation('common');
  const [complaints, setComplaints] = useState(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState('open');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setComplaints(await getAllComplaints());
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const closeSheet = useCallback(() => setSelected(null), []);
  const saved = (next) => {
    setComplaints((list) => list.map((c) => (c._id === next._id ? next : c)));
    setSelected(null);
    setNotice(t('admin.complaintSaved', { subject: next.subject }));
  };

  if (failed && !complaints) return <ErrorState onRetry={load} />;
  if (!complaints) return <SkeletonList count={4} label={t('ui.loading')} />;

  const order = sort || (view === 'open' ? 'oldest' : 'newest');
  const q = search.trim().toLowerCase();
  const matching = complaints.filter(
    (c) =>
      inView(c, view) &&
      (!q || [c.subject, c.description, c.user?.name, c.user?.email, c.user?.phone].join(' ').toLowerCase().includes(q))
  );
  const sorted = [...matching].sort((a, b) => (order === 'oldest' ? 1 : -1) * (new Date(a.createdAt) - new Date(b.createdAt)));
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const rows = sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const columns = [
    { key: 'subject', label: t('admin.colSubject'), primary: true, render: (c) => c.subject },
    { key: 'from', label: t('admin.colFrom'), render: (c) => c.user?.name || t('admin.unknownUser') },
    {
      key: 'about',
      label: t('admin.colAbout'),
      render: (c) =>
        c.shipment
          ? t('admin.route', { from: c.shipment.pickup?.city || '—', to: c.shipment.drop?.city || '—' })
          : c.order
            ? t('admin.orderRef', { id: c.order.orderId || '' })
            : '—',
    },
    { key: 'age', label: t('admin.colCreated'), render: (c) => timeSince(c.createdAt, i18n.language) },
    { key: 'status', label: t('admin.colStatus'), render: (c) => <StatusBadge status={c.status} /> },
  ];

  const resetPage = (fn) => (value) => {
    fn(value);
    setPage(1);
  };

  return (
    <>
      <div role="status" aria-live="polite" className={notice ? 'mb-4 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-primary' : 'sr-only'}>
        {notice && <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {notice}
      </div>

      <ListControls
        filters={VIEWS.map((v) => ({ value: v, label: t(`admin.complaintView_${v}`), count: complaints.filter((c) => inView(c, v)).length }))}
        filter={view}
        onFilter={resetPage((v) => {
          setView(v);
          setSort(null);
        })}
        filterLabel={t('admin.showOnly')}
        search={search}
        onSearch={resetPage(setSearch)}
        searchLabel={t('admin.searchComplaints')}
        sorts={[
          { value: 'oldest', label: t('admin.sortOldest') },
          { value: 'newest', label: t('admin.sortNewest') },
        ]}
        sort={order}
        onSort={resetPage(setSort)}
      />

      <div className="mt-4">
        {rows.length === 0 ? (
          <EmptyState
            icon={MessageSquareWarning}
            title={t(q ? 'admin.noMatchTitle' : view === 'open' ? 'admin.noOpenComplaintsTitle' : 'admin.noComplaintsTitle')}
            body={t(q ? 'admin.noMatchBody' : view === 'open' ? 'admin.noOpenComplaintsBody' : 'admin.noComplaintsBody')}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              caption={t('admin.complaintsTitle')}
              onRowClick={(c) => {
                setNotice('');
                setSelected(c);
              }}
            />
            <Pager page={current} pages={pages} total={sorted.length} pageSize={PAGE_SIZE} onPage={setPage} />
          </>
        )}
      </div>

      <ComplaintSheet key={selected?._id || 'none'} complaint={selected} onClose={closeSheet} onSaved={saved} />
    </>
  );
}
