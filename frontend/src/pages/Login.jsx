import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import AuthLayout from '../components/common/AuthLayout';
import FormInput from '../components/common/FormInput';
import { useAuth } from '../hooks/useAuth';
import { useTranslation } from 'react-i18next';

const roleRedirect = {
  buyer: '/buyer/dashboard',
  shipper: '/shipper/dashboard',
  driver: '/driver/dashboard',
  agency: '/agency/dashboard',
  admin: '/admin/dashboard',
};

const Login = () => {
  const { t } = useTranslation('auth');
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
  e.preventDefault();
  setError('');
  setLoading(true);
  
  try {
    const responseData = await login(form.email.trim(), form.password);
    
    // Extract the raw role string
    const extractedRole = responseData?.role || responseData?.user?.role || responseData?.data?.user?.role;
    
    console.log("--- CARGOZENTS AUTH DEBUGGER ---");
    console.log("1. Raw response from backend:", responseData);
    console.log("2. Extracted role string:", extractedRole);

    if (!extractedRole) {
      console.error("Login succeeded, but no role found in response payload:", responseData);
      setError(t('login.routingError'));
      return;
    }

    const normalizedRole = String(extractedRole).toLowerCase().trim();
    console.log("3. Normalized role for lookup:", normalizedRole);

    const redirectPath = roleRedirect[normalizedRole] || roleRedirect[extractedRole];
    console.log("4. Attempting redirection to path:", redirectPath);

    if (redirectPath) {
      navigate(redirectPath);
    } else {
      console.warn(`No explicit route mapping found for role: "${extractedRole}". Defaulting to fallback.`);
      navigate('/dashboard'); 
    }

  } catch (err) {
    const data = err.response?.data;
    if (err.response?.status === 403 && data?.userId) {
      navigate('/verify-otp', {
        state: { userId: data.userId, email: data.email, phone: data.phone },
      });
      return;
    }
    if (!err.response) {
      setError('Unable to reach server. Please check your connection.');
      return;
    }
    setError(data?.message || t('login.loginFailed'));
  } finally {
    setLoading(false);
  }
};

  return (
      <AuthLayout
        eyebrow={t('login.eyebrow')}
        title={t('login.title')}
        subtitle={t('login.subtitle')}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          <FormInput
            label={t('login.emailLabel')}
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            placeholder={t('login.emailPlaceholder')}
          />
          <FormInput
            label={t('login.passwordLabel')}
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            placeholder={t('login.passwordPlaceholder')}
          />

          {error && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {error}
            </p>
          )}

          <div className="flex items-center justify-between text-xs">
            <Link to="/forgot-password" className="text-[#5B7A70] hover:text-primary">
              {t('login.forgotPassword')}
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-accent py-3 font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
          >
            {loading ? t('login.loggingIn') : t('login.loginButton')}
          </button>

          <p className="text-center text-xs text-[#5B7A70]">
            {t('login.noAccount')}{' '}
            <Link to="/signup" className="text-primary hover:underline">
              {t('login.signUpLink')}
            </Link>
          </p>
        </form>
      </AuthLayout>
  );
};

export default Login;