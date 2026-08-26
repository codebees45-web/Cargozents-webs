import React from "react";
import { Outlet } from "react-router-dom";
import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import { useAuth } from '../hooks/useAuth';

const AgencyDashboard = () => {
  const { user } = useAuth();
  const { t } = useTranslation(['dashboard', 'common']);

  return (
    <DashboardLayout
      title={t('dashboard:agency.welcome', { name: user?.name?.split(' ')[0] || '', defaultValue: `Welcome back, ${user?.name?.split(' ')[0] || ''}` })}
      subtitle={t('dashboard:agency.subtitle', 'Managing agency logistics and active vehicle tracking.')}
    >
      <Outlet />
    </DashboardLayout>
  );
};

export default AgencyDashboard;