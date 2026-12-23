import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import AdminComplaintsPanel from '../components/complaints/AdminComplaintsPanel';

export default function AdminComplaints() {
  const { t } = useTranslation('common');
  return (
    <DashboardLayout title={t('admin.complaintsTitle')} subtitle={t('admin.complaintsSubtitle')}>
      <AdminComplaintsPanel />
    </DashboardLayout>
  );
}
