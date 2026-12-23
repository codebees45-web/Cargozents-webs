import { AlertTriangle, WifiOff, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import useOnlineStatus from '../../hooks/useOnlineStatus';

/** Error with a retry button. */
export function ErrorState({ title, body, onRetry }) {
  const { t } = useTranslation('common');
  return (
    <div role="alert" className="rounded-2xl border border-danger/30 bg-background px-6 py-10 text-center">
      <AlertTriangle className="mx-auto h-8 w-8 text-danger" aria-hidden="true" />
      <h3 className="mt-3 font-display text-base font-semibold text-primary">{title || t('ui.errorTitle')}</h3>
      <p className="mx-auto mt-1 max-w-sm text-sm text-muted">{body || t('ui.errorBody')}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-primary/20 px-5 text-sm font-semibold text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t('ui.retry')}
        </button>
      )}
    </div>
  );
}

/** Thin banner shown only while the device is offline. */
export function OfflineBanner() {
  const { t } = useTranslation('common');
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div role="status" className="flex items-center gap-2 bg-warning/15 px-4 py-2 text-sm font-medium text-primary">
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
      {t('ui.offline')}
    </div>
  );
}
