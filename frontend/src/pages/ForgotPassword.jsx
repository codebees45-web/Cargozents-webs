import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/common/AuthLayout';
import FormInput from '../components/common/FormInput';
import { forgotPassword } from '../services/authService';

const ForgotPassword = () => {
  const { t } = useTranslation(['dashboard', 'common', 'shipment']);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await forgotPassword({ email });
      setSent(true);
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout eyebrow="CHECK YOUR EMAIL" title={t('dashboard:auto.codesent', "Code sent")}>
        <p className="text-sm text-[#5B7A70]">{t('dashboard:auto.ifanaccountexis', "If an account exists for")}<span className="text-primary">{email}</span>, a reset code is on its way.
        </p>
        <button
          onClick={() => navigate('/reset-password', { state: { email } })}
          className="mt-6 w-full rounded-lg bg-accent py-3 font-semibold text-primary transition hover:shadow-glow"
        >{t('dashboard:auto.ihavethecode', "I have the code")}</button>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      eyebrow="RESET PASSWORD"
      title={t('dashboard:auto.forgotyourpassw', "Forgot your password?")}
      subtitle={t('dashboard:auto.enteryouremaila', "Enter your email and we'll send a reset code.")}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <FormInput
          label={t('dashboard:auto.email', "EMAIL")}
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t('dashboard:auto.youexamplecom', "you@example.com")}
        />
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-accent py-3 font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
        >
          {loading ? 'Sending…' : 'Send reset code'}
        </button>
        <p className="text-center text-xs text-[#5B7A70]">
          <Link to="/login" className="text-primary hover:underline">{t('dashboard:auto.backtologin', "Back to login")}</Link>
        </p>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
