import { useTranslation } from 'react-i18next';
import Skeleton, { SkeletonText } from '../ui/Skeleton';

/** Shown while a page's code is loading. Never suspends itself. */
export default function RouteFallback() {
  const { t } = useTranslation('common', { useSuspense: false });
  return (
    <div role="status" className="min-h-[100dvh] bg-background px-4 py-6 sm:px-6">
      <span className="sr-only">{t('ui.loading', { defaultValue: 'Loading' })}</span>
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-1/2" />
        <SkeletonText lines={3} />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  );
}
