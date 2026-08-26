import { useTranslation } from 'react-i18next';
import DashboardLayout from '../components/common/DashboardLayout';
import AdminComplaintsPanel from '../components/complaints/AdminComplaintsPanel';

export default function AdminComplaints() {
  const { t } = useTranslation(['dashboard', 'common']);
  return (
    <DashboardLayout title="Manage complaints" subtitle="Review and resolve complaints raised across the network.">
      <div className="mx-auto max-w-3xl">
        <AdminComplaintsPanel />
      </div>
    </DashboardLayout>
  );
}