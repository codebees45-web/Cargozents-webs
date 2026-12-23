import { Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import { useAuth } from '../hooks/useAuth';

// Title and subtitle keys for each agency screen (they share one layout).
const SCREENS = [
  { match: /^\/agency(\/(overview|dashboard))?$/, title: null, subtitle: 'agency.homeSubtitle' },
  { match: /^\/agency\/trips$/, title: 'agency.tripsTitle', subtitle: 'agency.tripsSubtitle' },
  { match: /^\/agency\/fleet\/map$/, title: 'agency.mapTitle', subtitle: 'agency.mapSubtitle' },
  { match: /^\/agency\/fleet$/, title: 'agency.fleetTitle', subtitle: 'agency.fleetSubtitle' },
  { match: /^\/agency\/drivers$/, title: 'agency.driversTitle', subtitle: 'agency.driversSubtitle' },
  { match: /^\/agency\/prebooking$/, title: 'agency.prebookTitle', subtitle: 'agency.prebookSubtitle' },
];

const AgencyDashboard = () => {
  const { user } = useAuth();
  const { t } = useTranslation('common');
  const path = useLocation().pathname.replace(/\/+$/, '');
  const screen = SCREENS.find((s) => s.match.test(path));
  const firstName = user?.name?.split(' ')[0] || '';

  const title = !screen
    ? ''
    : screen.title
    ? t(screen.title)
    : firstName
    ? t('shipper.hello', { name: firstName })
    : t('tabs.home');

  return (
    <DashboardLayout title={title} subtitle={screen ? t(screen.subtitle) : ''}>
      <Outlet />
    </DashboardLayout>
  );
};

export default AgencyDashboard;
