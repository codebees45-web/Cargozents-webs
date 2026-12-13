import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// "/dashboard" sends each user to their own role's dashboard.
export default function DashboardRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;

  const role = user?.role?.toLowerCase();
  const known = ['buyer', 'shipper', 'driver', 'agency', 'admin'].includes(role);
  return <Navigate to={known ? `/${role}/dashboard` : '/login'} replace />;
}
