import React from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import { useAuth } from '../hooks/useAuth';

const AgencyDashboard = () => {
  const { user } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);
  const { pathname } = useLocation();
  const normalized = pathname.replace(/\/+$/, '');
  const isOverview =
    normalized === '/agency' ||
    normalized === '/agency/overview' ||
    normalized === '/agency/dashboard';

  return (
    <DashboardLayout
      title={
        isOverview
          ? t('dashboard:agency.welcome', { name: user?.name?.split(' ')[0] || '', defaultValue: `Welcome back, ${user?.name?.split(' ')[0] || ''}` })
          : ''
      }
      subtitle={
        isOverview
          ? t('dashboard:agency.subtitle', 'Managing agency logistics and active vehicle tracking.')
          : ''
      }
    >
      <Outlet />
    </DashboardLayout>
  );
};

export default AgencyDashboard;