import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import BottomSheet from '../ui/BottomSheet';

/**
 * "Are you sure?" for admin actions that change someone's account or money.
 * Pass a stable `onClose` (useCallback): BottomSheet re-focuses when it changes.
 */
export default function ConfirmSheet({ open, title, confirmLabel, onConfirm, onClose, busy = false, error = '', confirmDisabled = false, children }) {
  const { t } = useTranslation('common');
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={title}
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
            onClick={onConfirm}
            disabled={busy || confirmDisabled}
            aria-busy={busy || undefined}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-base font-bold text-navy transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="text-base text-primary">{children}</div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      )}
    </BottomSheet>
  );
}
