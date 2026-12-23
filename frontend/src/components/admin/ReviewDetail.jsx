import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CircleAlert, FileText, Truck, User } from 'lucide-react';
import FilePreview from './FilePreview';
import DecisionBar from './DecisionBar';
import Skeleton, { SkeletonText } from '../ui/Skeleton';
import { ErrorState } from '../ui/ScreenStates';
import { useTruckTypeLabel } from '../agency/TruckCard';
import api from '../../services/api';
import { dateTime } from '../../utils/adminFormat';

export const KIND_ICON = { document: FileText, truck: Truck, driver: User };

const Tel = ({ phone }) =>
  phone ? (
    <a href={`tel:${phone}`} className="font-semibold text-primary underline underline-offset-4">
      {phone}
    </a>
  ) : null;

function Facts({ rows }) {
  const shown = rows.filter((r) => r && r.value !== undefined && r.value !== null && r.value !== '');
  return (
    <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {shown.map((r) => (
        <div key={r.label} className="min-w-0">
          <dt className="text-sm text-muted">{r.label}</dt>
          <dd className="mt-0.5 break-words text-base text-primary">{r.value}</dd>
          {r.hint && <dd className="mt-0.5 text-sm text-muted">{r.hint}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** Picks which file to look at; one preview frame keeps the buttons close. */
function Files({ files }) {
  const { t } = useTranslation('common');
  const [current, setCurrent] = useState(files[0]?.key);
  const file = files.find((f) => f.key === current) || files[0];
  if (!file) return null;

  return (
    <section className="mt-6" aria-label={t('admin.filesTitle')}>
      {files.length > 1 && (
        <div role="group" aria-label={t('admin.chooseFile')} className="mb-3 flex flex-wrap gap-2">
          {files.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={f.key === file.key}
              onClick={() => setCurrent(f.key)}
              className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                f.key === file.key ? 'border-primary bg-primary text-background' : 'border-primary/20 text-primary hover:bg-secondary'
              }`}
            >
              {f.statusLabel ? t('admin.fileWithStatus', { file: f.label, status: f.statusLabel }) : f.label}
            </button>
          ))}
        </div>
      )}
      {file.note && <p className="mb-2 text-sm text-primary">{t('admin.docRejectedFor', { reason: file.note })}</p>}
      <FilePreview key={file.key} file={file} />
    </section>
  );
}

/** Where a driver, truck or document stands, in words (not colour alone). */
export function StatusChip({ status }) {
  const { t } = useTranslation('common');
  const tone = {
    approved: 'border-success/40',
    active: 'border-success/40',
    waiting: 'border-primary/20',
    nothingSent: 'border-primary/20',
    notApproved: 'border-primary/20',
    changesAsked: 'border-warning/60',
    suspended: 'border-danger/50',
  }[status];
  return <span className={`inline-flex min-h-[28px] items-center rounded-full border bg-secondary px-3 text-sm font-semibold text-primary ${tone}`}>{t(`admin.state_${status}`)}</span>;
}

/**
 * One thing to check — a document, a truck or a driver account — with its
 * details and files above Approve / Reject. `queueItem` (from the review
 * queue) fills the heading at once; drivers and trucks load their files from
 * the review routes. `onDecided({ itemKey, outcome })` runs after a decision
 * is saved. Bump `version` to reload after a change made elsewhere.
 */
export default function ReviewDetail({ itemKey, queueItem, onDecided, onBack, backLabel, headingRef, version = 0 }) {
  const { t, i18n } = useTranslation('common');
  const lng = i18n.language;
  const headingId = useId();
  const typeLabel = useTruckTypeLabel();
  const docType = (type) => t(`admin.docType_${type}`, { defaultValue: type });
  const sep = itemKey.indexOf(':');
  const kind = itemKey.slice(0, sep);
  const id = itemKey.slice(sep + 1);

  const [state, setState] = useState({ key: null, body: null, failed: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (kind !== 'driver' && kind !== 'truck') return undefined;
    let cancelled = false;
    // Keep what's on screen while reloading the same item; clear it for a new one.
    setState((s) => (s.key === itemKey ? { ...s, failed: null } : { key: itemKey, body: null, failed: null }));
    api
      .get(kind === 'driver' ? `/admin/drivers/${id}/review` : `/admin/vehicles/${id}/review`)
      .then(({ data }) => {
        if (!cancelled) setState({ key: itemKey, body: data, failed: null });
      })
      .catch((err) => {
        if (!cancelled) setState((s) => ({ ...s, key: itemKey, failed: err?.response?.status === 404 ? 'missing' : 'error' }));
      });
    return () => {
      cancelled = true;
    };
  }, [itemKey, kind, id, version, attempt]);

  const body = state.key === itemKey ? state.body : null;
  const failed = state.key === itemKey ? state.failed : null;
  const done = (outcome) => onDecided?.({ itemKey, outcome });

  // Per kind: heading, status, facts, files and what the decision does.
  let view = null;
  if (kind === 'document' && queueItem) {
    const owner = queueItem.owner;
    const expired = queueItem.expiryDate && new Date(queueItem.expiryDate) < new Date();
    view = {
      kindLabel: t('admin.kind_document'),
      title: docType(queueItem.type),
      status: 'waiting',
      facts: [
        owner && { label: t('admin.owner'), value: `${owner.name} · ${t(`roles.${owner.role}`, { defaultValue: owner.role })}` },
        owner?.phone && { label: t('admin.phone'), value: <Tel phone={owner.phone} /> },
        queueItem.vehicle && { label: t('admin.truck'), value: `${queueItem.vehicle.registrationNumber} · ${typeLabel(queueItem.vehicle.type)}` },
        queueItem.expiryDate && {
          label: t('admin.expires'),
          value: `${new Date(queueItem.expiryDate).toLocaleDateString(lng === 'en' ? 'en-IN' : lng)}${expired ? ` · ${t('admin.expired')}` : ''}`,
        },
        { label: t('admin.numberRead'), value: queueItem.readNumber, hint: t('admin.numberReadHint') },
        { label: t('admin.sent'), value: dateTime(queueItem.since, lng) },
      ],
      files: [{ key: `doc:${id}`, label: docType(queueItem.type), documentId: id }],
      approveLabel: t('admin.approveDocument'),
      approve: async () => {
        await api.patch(`/admin/documents/${id}/review`, { status: 'approved' });
        done('approved');
      },
      reject: async (reason) => {
        await api.patch(`/admin/documents/${id}/review`, { status: 'rejected', rejectionReason: reason });
        done('rejected');
      },
    };
  } else if (kind === 'driver' && body?.driver) {
    const d = body.driver;
    const docs = body.documents || [];
    const sentSomething = Boolean(d.driverProfile?.licensePhoto || d.driverProfile?.idProofPhoto || d.driverProfile?.licenseNumber || docs.length);
    const status = d.isSuspended
      ? 'suspended'
      : d.isApproved
        ? 'approved'
        : d.driverProfile?.reviewNote
          ? 'changesAsked'
          : sentSomething
            ? 'waiting'
            : 'nothingSent';
    const hasDoc = (type) => docs.some((x) => x.type === type);
    view = {
      kindLabel: t('admin.kind_driver'),
      title: d.name,
      status,
      note: d.driverProfile?.reviewNote,
      facts: [
        d.phone && { label: t('admin.phone'), value: <Tel phone={d.phone} /> },
        { label: t('admin.email'), value: d.email },
        { label: t('admin.licenceNumber'), value: d.driverProfile?.licenseNumber || t('admin.notGiven') },
        { label: t('admin.joined'), value: dateTime(d.createdAt, lng) },
        (body.trucks || []).length > 0 && {
          label: t('admin.trucks'),
          value: body.trucks.map((v) => (v.isVerified ? v.registrationNumber : t('admin.truckNotVerified', { reg: v.registrationNumber }))).join(', '),
        },
      ],
      files: [
        (d.driverProfile?.licensePhoto || !hasDoc('driving_license')) && { key: 'licence', label: t('admin.file_licence'), src: d.driverProfile?.licensePhoto },
        { key: 'idProof', label: t('admin.file_idProof'), src: d.driverProfile?.idProofPhoto },
        d.profileImage && { key: 'photo', label: t('admin.file_photo'), src: d.profileImage },
        ...docs.map((x) => ({
          key: `doc:${x._id}`,
          label: docType(x.type),
          statusLabel: t(`admin.docState_${x.status}`, { defaultValue: x.status }),
          note: x.status === 'rejected' ? x.rejectionReason : '',
          documentId: x._id,
        })),
      ].filter(Boolean),
      approveLabel: t('admin.approveDriver'),
      revokeOnly: status === 'approved',
      approve: async () => {
        await api.patch(`/admin/drivers/${id}/verify`, { isApproved: true });
        done('approved');
      },
      reject: async (reason) => {
        await api.patch(`/admin/drivers/${id}/verify`, { isApproved: false, reason });
        done('rejected');
      },
    };
  } else if (kind === 'truck' && body?.vehicle) {
    const v = body.vehicle;
    const docs = body.documents || [];
    const status = v.isVerified ? 'approved' : v.reviewNote ? 'changesAsked' : 'waiting';
    const hasDoc = (type) => docs.some((x) => x.type === type);
    const photos = (v.photos || []).filter(Boolean);
    view = {
      kindLabel: t('admin.kind_truck'),
      title: v.registrationNumber,
      status,
      note: v.reviewNote,
      facts: [
        { label: t('admin.truckType'), value: typeLabel(v.type) },
        { label: t('admin.capacity'), value: v.capacityWeight ? t('ui.kg', { kg: Number(v.capacityWeight).toLocaleString('en-IN') }) : null },
        v.agency && { label: t('admin.agency'), value: <>{v.agency.name} · <Tel phone={v.agency.phone} /></> },
        { label: t('admin.driver'), value: v.driver ? <>{v.driver.name} · <Tel phone={v.driver.phone} /></> : t('admin.noDriverYet') },
        { label: t('admin.added'), value: dateTime(v.createdAt, lng) },
      ],
      files: [
        ...(photos.length
          ? photos.map((src, i) => ({ key: `photo${i}`, label: t('admin.file_truckPhoto', { n: i + 1 }), src }))
          : [{ key: 'photo0', label: t('admin.file_truckPhoto', { n: 1 }) }]),
        (v.documents?.rcBook || !hasDoc('rc')) && { key: 'rc', label: t('admin.file_rc'), src: v.documents?.rcBook },
        (v.documents?.insurance || !hasDoc('insurance')) && { key: 'insurance', label: t('admin.file_insurance'), src: v.documents?.insurance },
        (v.documents?.permit || !hasDoc('permit')) && { key: 'permit', label: t('admin.file_permit'), src: v.documents?.permit },
        ...docs.map((x) => ({
          key: `doc:${x._id}`,
          label: docType(x.type),
          statusLabel: t(`admin.docState_${x.status}`, { defaultValue: x.status }),
          note: x.status === 'rejected' ? x.rejectionReason : '',
          documentId: x._id,
        })),
      ].filter(Boolean),
      approveLabel: t('admin.approveTruck'),
      revokeOnly: status === 'approved',
      approve: async () => {
        await api.patch(`/admin/vehicles/${id}/verify`, { isVerified: true });
        done('approved');
      },
      reject: async (reason) => {
        await api.patch(`/admin/vehicles/${id}/verify`, { isVerified: false, reason });
        done('rejected');
      },
    };
  }

  const Icon = KIND_ICON[kind] || FileText;
  const placeholderTitle = queueItem ? queueItem.name || queueItem.registrationNumber || '' : '';

  return (
    <article aria-labelledby={headingId} className="rounded-2xl border border-primary/10 bg-background p-4 sm:p-6">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg pr-3 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {backLabel}
        </button>
      )}

      <p className="flex items-center gap-2 text-sm text-muted">
        <Icon className="h-4 w-4" aria-hidden="true" />
        {view?.kindLabel || t(`admin.kind_${kind}`, { defaultValue: '' })}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <h2 id={headingId} ref={headingRef} tabIndex={-1} className="font-display text-xl font-bold text-primary outline-none">
          {view?.title || placeholderTitle || (failed ? t('admin.itemMissingTitle') : t('ui.loading'))}
        </h2>
        {view && <StatusChip status={view.status} />}
      </div>

      {kind === 'document' && !queueItem ? (
        <p className="mt-4 text-base text-primary">{t('admin.itemGone')}</p>
      ) : failed === 'missing' ? (
        <p className="mt-4 text-base text-primary">{t('admin.itemMissing')}</p>
      ) : failed && !view ? (
        <div className="mt-4">
          <ErrorState onRetry={() => setAttempt((n) => n + 1)} />
        </div>
      ) : !view ? (
        <div role="status" className="mt-4 space-y-4">
          <span className="sr-only">{t('ui.loading')}</span>
          <SkeletonText lines={3} />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : (
        <>
          {view.note && view.status !== 'approved' && (
            <p className="mt-4 flex gap-2 rounded-xl border border-warning/60 bg-secondary p-3 text-sm text-primary">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('admin.changesAskedNote', { note: view.note })}</span>
            </p>
          )}
          {view.status === 'suspended' && <p className="mt-4 text-sm text-primary">{t('admin.suspendedNote')}</p>}

          <Facts rows={view.facts} />
          <Files key={itemKey} files={view.files} />

          <DecisionBar
            key={`${itemKey}:${view.status}`}
            approveLabel={view.approveLabel}
            rejectLabel={view.revokeOnly ? t('admin.revokeApproval') : t('admin.reject')}
            sendLabel={view.revokeOnly ? t('admin.revokeAndSend') : undefined}
            onApprove={view.revokeOnly ? undefined : view.approve}
            onReject={view.reject}
          />
        </>
      )}
    </article>
  );
}
