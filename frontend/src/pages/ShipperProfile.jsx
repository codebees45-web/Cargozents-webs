import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, CreditCard, FileText, LifeBuoy, LogOut, Settings } from 'lucide-react';
import DashboardLayout from '../components/common/DashboardLayout';
import { SkeletonList } from '../components/ui/Skeleton';
import { ErrorState } from '../components/ui/ScreenStates';
import AccountSection from '../components/shipper/profile/AccountSection';
import PickupAddressSection from '../components/shipper/profile/PickupAddressSection';
import SellingModeSection from '../components/shipper/profile/SellingModeSection';
import { getProfile } from '../services/authService';
import { useAuth } from '../hooks/useAuth';

const LINKS = [
  { to: '/shipper/documents', icon: FileText, key: 'profile.linkDocuments' },
  { to: '/shipper/subscription', icon: CreditCard, key: 'profile.linkSubscription' },
  { to: '/shipper/settings', icon: Settings, key: 'profile.linkSettings' },
  { to: '/shipper/support', icon: LifeBuoy, key: 'profile.linkSupport' },
];

/**
 * Shipper profile: only fields the server stores. Each section saves on
 * its own (see components/shipper/profile).
 */
export default function ShipperProfile() {
  const { t } = useTranslation('common');
  const { user, updateUser, logout } = useAuth();
  const [state, setState] = useState('loading'); // loading | ready | error

  // The login session lacks the phone and saved address; load the full profile.
  const load = useCallback(async () => {
    setState('loading');
    try {
      const { data } = await getProfile();
      updateUser({ ...user, ...data.user });
      setState('ready');
    } catch {
      setState('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onSaved = (fresh) => updateUser({ ...user, ...fresh });

  return (
    <DashboardLayout title={t('profile.title')} subtitle={t('profile.subtitle')}>
      <div className="mx-auto max-w-2xl space-y-6">
        {state === 'loading' ? (
          <SkeletonList count={3} label={t('ui.loading')} />
        ) : state === 'error' ? (
          <ErrorState onRetry={load} />
        ) : (
          <>
            <AccountSection user={user} onSaved={onSaved} />
            <PickupAddressSection user={user} onSaved={onSaved} />
            <SellingModeSection user={user} onSaved={onSaved} />

            <nav aria-label={t('profile.moreLinks')}>
              <ul className="divide-y divide-primary/10 rounded-2xl border border-primary/10 bg-background">
                {LINKS.map(({ to, icon: Icon, key }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      className="flex min-h-[56px] items-center gap-3 px-4 text-base font-medium text-primary transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="flex-1">{t(key)}</span>
                      <ChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <button
              type="button"
              onClick={logout}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-2 text-base font-semibold text-danger transition hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
              {t('profile.logout')}
            </button>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
