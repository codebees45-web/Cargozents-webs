import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CircleAlert, CircleCheck, Loader2, Wallet } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import EmptyState from '../components/common/EmptyState';
import BottomSheet from '../components/ui/BottomSheet';
import StatusBadge from '../components/ui/StatusBadge';
import DataTable from '../components/admin/DataTable';
import ListControls from '../components/admin/ListControls';
import Pager from '../components/admin/Pager';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import useServerList from '../hooks/useServerList';
import useDebouncedValue from '../hooks/useDebouncedValue';
import api from '../services/api';
import { dateTime, rupees, timeSince } from '../utils/adminFormat';

const VIEWS = ['open', 'completed', 'rejected', 'all'];
const OPEN = ['pending', 'processing'];

const btnQuiet =
  'min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
const btnMain =
  'inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-navy transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

function Fact({ label, children }) {
  if (children === undefined || children === null || children === '') return null;
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-base text-primary">{children}</dd>
    </div>
  );
}

/** One payout: where to send the money, then Mark as paid, or Reject with a reason. */
function PayoutSheet({ payout, onClose, onDone }) {
  const { t, i18n } = useTranslation('common');
  const lng = i18n.language;
  const id = useId();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (rejecting) boxRef.current?.focus();
  }, [rejecting]);

  if (!payout) return <BottomSheet open={false} onClose={onClose} title="" />;

  const bank = payout.bankDetails || {};
  const hasPayTo = Boolean(bank.upiId || bank.accountNumber);
  const isOpen = OPEN.includes(payout.status);

  const decide = async (status) => {
    if (status === 'rejected' && reason.trim().length < 3) {
      setError(t('admin.reasonRequired'));
      boxRef.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await api.patch(`/admin/payouts/${payout._id}`, status === 'rejected' ? { status, notes: reason.trim() } : { status });
      onDone(data.payout, status);
    } catch (err) {
      setError(err?.response?.data?.message || t('admin.decisionFailed'));
      if (err?.response?.status === 409) onDone(null, 'conflict');
    } finally {
      setBusy(false);
    }
  };

  const footer = !isOpen ? null : rejecting ? (
    <div className="flex flex-col-reverse gap-2 pb-3 sm:flex-row sm:justify-end">
      <button
        type="button"
        className={btnQuiet}
        disabled={busy}
        onClick={() => {
          setRejecting(false);
          setError('');
        }}
      >
        {t('admin.cancel')}
      </button>
      <button type="button" className={btnMain} disabled={busy} aria-busy={busy || undefined} onClick={() => decide('rejected')}>
        {busy && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {t('admin.sendReason')}
      </button>
    </div>
  ) : (
    <div className="flex flex-col-reverse gap-2 pb-3 sm:flex-row sm:justify-end">
      <button type="button" className={btnQuiet} disabled={busy} onClick={() => setRejecting(true)}>
        {t('admin.reject')}
      </button>
      <button type="button" className={btnMain} disabled={busy} aria-busy={busy || undefined} onClick={() => decide('completed')}>
        {busy && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {t('admin.markPaid')}
      </button>
    </div>
  );

  return (
    <BottomSheet open onClose={onClose} title={t('admin.payoutTitle', { name: payout.driver?.name || t('admin.unknownDriver') })} footer={footer}>
      <p className="font-display text-3xl font-bold text-primary">{rupees(payout.amount)}</p>
      <div className="mt-2">
        <StatusBadge status={payout.status} />
      </div>

      {isOpen && hasPayTo && <p className="mt-4 text-sm text-primary">{t('admin.payFirst', { amount: rupees(payout.amount) })}</p>}
      {!hasPayTo && (
        <p className="mt-4 flex gap-2 rounded-xl border border-warning/60 bg-secondary p-3 text-sm text-primary">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('admin.noPayDetailsLong')}
        </p>
      )}

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <Fact label={t('admin.phone')}>
          {payout.driver?.phone && (
            <a href={`tel:${payout.driver.phone}`} className="font-semibold underline underline-offset-4">
              {payout.driver.phone}
            </a>
          )}
        </Fact>
        <Fact label={t('admin.upiId')}>{bank.upiId}</Fact>
        <Fact label={t('admin.accountName')}>{bank.accountName}</Fact>
        <Fact label={t('admin.accountNumber')}>{bank.accountNumber}</Fact>
        <Fact label={t('admin.ifsc')}>{bank.ifscCode}</Fact>
        <Fact label={t('admin.requested')}>{dateTime(payout.createdAt, lng)}</Fact>
        <Fact label={t('admin.decidedAt')}>{payout.processedAt ? dateTime(payout.processedAt, lng) : ''}</Fact>
        <Fact label={t('admin.reasonGiven')}>{payout.status === 'rejected' ? payout.notes : ''}</Fact>
      </dl>

      {rejecting && (
        <div className="mt-5">
          <label htmlFor={`${id}-reason`} className="block text-sm font-semibold text-primary">
            {t('admin.reasonLabel')}
          </label>
          <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
            {t('admin.payoutReasonHint')}
          </p>
          <textarea
            id={`${id}-reason`}
            ref={boxRef}
            rows={3}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
            className={`mt-2 w-full rounded-xl border bg-background px-4 py-3 text-base text-primary outline-none focus:border-primary ${error ? 'border-danger' : 'border-primary/15'}`}
          />
        </div>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </BottomSheet>
  );
}

/** Driver withdrawal requests: open ones first, oldest first. */
export default function AdminPayouts() {
  const { t, i18n } = useTranslation('common');
  const [view, setView] = useState('open');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(null);
  const q = useDebouncedValue(search.trim());
  const order = sort || (view === 'open' ? 'oldest' : 'newest');
  const list = useServerList('/admin/payouts', { status: view === 'all' ? undefined : view, q: q || undefined, sort: order }, { key: 'payouts' });
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState('');

  const closeSheet = useCallback(() => setSelected(null), []);

  const done = (payout, outcome) => {
    list.reload();
    if (outcome === 'conflict') return;
    setNotice(t(outcome === 'completed' ? 'admin.payoutPaid' : 'admin.payoutRejected', { name: payout?.driver?.name || '', amount: rupees(payout?.amount) }));
    setSelected(null);
  };

  const payTo = (p) =>
    p.bankDetails?.upiId
      ? t('admin.payToUpi', { id: p.bankDetails.upiId })
      : p.bankDetails?.accountNumber
        ? t('admin.payToBank', { last4: String(p.bankDetails.accountNumber).slice(-4) })
        : t('admin.noPayDetails');

  const columns = [
    { key: 'driver', label: t('admin.colDriver'), primary: true, render: (p) => p.driver?.name || t('admin.unknownDriver') },
    { key: 'amount', label: t('admin.colAmount'), render: (p) => <span className="font-semibold">{rupees(p.amount)}</span> },
    { key: 'payTo', label: t('admin.colPayTo'), render: payTo },
    { key: 'requested', label: t('admin.colRequested'), render: (p) => timeSince(p.createdAt, i18n.language) },
    { key: 'status', label: t('admin.colStatus'), render: (p) => <StatusBadge status={p.status} /> },
  ];

  return (
    <DashboardLayout title={t('admin.payoutsTitle')} subtitle={t('admin.payoutsSubtitle')}>
      <div role="status" aria-live="polite" className={notice ? 'mb-4 flex items-center gap-2 rounded-xl bg-secondary px-4 py-3 text-sm font-semibold text-primary' : 'sr-only'}>
        {notice && <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />}
        {notice}
      </div>

      <ListControls
        filters={VIEWS.map((v) => ({ value: v, label: t(`admin.payoutView_${v}`) }))}
        filter={view}
        onFilter={(v) => {
          setView(v);
          setSort(null);
          setNotice('');
        }}
        filterLabel={t('admin.showOnly')}
        search={search}
        onSearch={setSearch}
        searchLabel={t('admin.searchPayouts')}
        sorts={[
          { value: 'oldest', label: t('admin.sortOldest') },
          { value: 'newest', label: t('admin.sortNewest') },
        ]}
        sort={order}
        onSort={setSort}
      />

      <div className="mt-4">
        {list.failed && !list.rows.length ? (
          <ErrorState body={list.failed === 'forbidden' ? t('admin.notAdmin') : undefined} onRetry={list.reload} />
        ) : list.loading ? (
          <SkeletonList count={4} label={t('ui.loading')} />
        ) : list.rows.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={t(q ? 'admin.noMatchTitle' : view === 'open' ? 'admin.noOpenPayoutsTitle' : 'admin.noPayoutsTitle')}
            body={t(q ? 'admin.noMatchBody' : view === 'open' ? 'admin.noOpenPayoutsBody' : 'admin.noPayoutsBody')}
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={list.rows}
              caption={t('admin.payoutsTitle')}
              onRowClick={(p) => {
                setNotice('');
                setSelected(p);
              }}
            />
            <Pager page={list.page} pages={list.pages} total={list.total} pageSize={list.pageSize} onPage={list.setPage} />
          </>
        )}
      </div>

      <PayoutSheet key={selected?._id || 'none'} payout={selected} onClose={closeSheet} onDone={done} />
    </DashboardLayout>
  );
}
