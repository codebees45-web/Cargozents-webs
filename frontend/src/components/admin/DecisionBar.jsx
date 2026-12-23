import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import StickyActionBar from '../ui/StickyActionBar';

/**
 * Approve, or reject with a reason. The reason is required because the
 * person sees it and needs to know what to fix. Leave `onApprove` out when
 * only a reversal is possible (e.g. revoking an approval); the reversal then
 * shows as a quiet button until it's chosen.
 *
 * `onApprove()` / `onReject(reason)` return promises; a server message from a
 * failed call is shown next to the buttons. Give this a `key` per item so its
 * state resets when the item changes.
 */
export default function DecisionBar({ approveLabel, rejectLabel, sendLabel, onApprove, onReject }) {
  const { t } = useTranslation('common');
  const id = useId();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    if (rejecting) boxRef.current?.focus();
  }, [rejecting]);

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(err?.response?.data?.message || t('admin.decisionFailed'));
    } finally {
      setBusy(false);
    }
  };

  const sendRejection = () => {
    if (reason.trim().length < 3) {
      setError(t('admin.reasonRequired'));
      boxRef.current?.focus();
      return;
    }
    run(() => onReject(reason.trim()));
  };

  const errorText = error && (
    <p id={`${id}-err`} role="alert" className="mt-2 text-sm text-danger">
      {error}
    </p>
  );

  if (rejecting) {
    return (
      <div className="mt-6">
        <label htmlFor={`${id}-reason`} className="block text-sm font-semibold text-primary">
          {t('admin.reasonLabel')}
        </label>
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {t('admin.reasonHint')}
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
          className={`mt-2 w-full rounded-xl border bg-background px-4 py-3 text-base text-primary outline-none focus:border-primary ${
            error ? 'border-danger' : 'border-primary/15'
          }`}
        />
        {errorText}
        <StickyActionBar
          primary={{ label: sendLabel || t('admin.sendReason'), onClick: sendRejection, loading: busy }}
          secondary={{
            label: t('admin.cancel'),
            onClick: () => {
              setRejecting(false);
              setError('');
            },
            disabled: busy,
          }}
        />
      </div>
    );
  }

  if (!onApprove) {
    return (
      <div className="mt-6">
        <button
          type="button"
          onClick={() => setRejecting(true)}
          className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          {rejectLabel}
        </button>
      </div>
    );
  }

  return (
    <div>
      {errorText}
      <StickyActionBar
        primary={{ label: approveLabel, onClick: () => run(onApprove), loading: busy }}
        secondary={{ label: rejectLabel, onClick: () => setRejecting(true), disabled: busy }}
      />
    </div>
  );
}
