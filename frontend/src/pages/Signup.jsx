import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/common/AuthLayout';
import FormInput from '../components/common/FormInput';
import TruckLoader from '../components/common/TruckLoader';
import { registerUser } from '../services/authService';
import { useTranslation } from 'react-i18next';

const roles = [
  { value: 'buyer', label: 'BUYER' },
  { value: 'shipper', label: 'SHIPPER' },
  { value: 'driver', label: 'DRIVER' },
  { value: 'agency', label: 'AGENCY' },
];

const Signup = () => {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: searchParams.get('role') || 'buyer',
    shipperMode: 'both',
    agencyProfile: {
      companyName: '',
      gstNumber: '',
      address: { line1: '', city: '', state: '', pincode: '' },
    },
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const isAgency = form.role === 'agency';

  const shipperModes = [
    { value: 'catalog', label: t('signup.sellProducts') },
    { value: 'raw_shipment', label: t('signup.postShipments') },
    { value: 'both', label: t('signup.both') },
  ];

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleAgencyChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      agencyProfile: { ...prev.agencyProfile, [name]: value },
    }));
  };

  const handleAgencyAddressChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      agencyProfile: {
        ...prev.agencyProfile,
        address: { ...prev.agencyProfile.address, [name]: value },
      },
    }));
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  setError('');
  setLoading(true);
  
  try {
    const payload = { ...form };
    if (isAgency) {
      payload.name = form.agencyProfile?.companyName || form.name;
    } else {
      delete payload.agencyProfile;
    }

    const { data } = await registerUser(payload);
    
    const resolvedUserId = data?.userId || data?.id || data?.user?.id || data?.user?.userId;

    if (resolvedUserId) {
      localStorage.setItem('temp_otp_userId', resolvedUserId);
    }
    if (form.email) {
      localStorage.setItem('temp_otp_email', form.email);
    }
    if (form.phone) {
      localStorage.setItem('temp_otp_phone', form.phone);
    }

    navigate('/verify-otp', { 
      state: { 
        userId: resolvedUserId,
        email: form.email,
        phone: form.phone
      } 
    });

  } catch (err) {
    console.error("Signup error details:", err);
    setError(err.response?.data?.message || t('signup.error'));
  } finally {
    setLoading(false);
  }
};

  return (
    <>
      {loading && <TruckLoader label={t('signup.creatingLabel')} />}
      <AuthLayout
        eyebrow={t('signup.eyebrow')}
        title={t('signup.title')}
        subtitle={t('signup.subtitle')}
      >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <span className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{t('signup.roleLabel')}</span>
          <div className="mt-1.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {roles.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setForm({ ...form, role: r.value })}
                className={`min-h-[44px] sm:min-h-0 rounded-lg border px-3 py-2 font-mono-ls text-xs sm:text-[11px] transition ${
                  form.role === r.value
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-primary/15 text-[#5B7A70] hover:border-primary/30'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {form.role === 'shipper' && (
          <div>
            <span className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">
              {t('signup.whatYoullDo')}
            </span>
            <select
              name="shipperMode"
              value={form.shipperMode}
              onChange={handleChange}
              className="mt-1.5 w-full min-h-[44px] sm:min-h-0 rounded-lg border border-primary/15 bg-secondary/40 px-4 py-2.5 text-base sm:text-sm text-primary outline-none focus:border-primary/60"
            >
              {shipperModes.map((m) => (
                <option key={m.value} value={m.value} className="bg-secondary">
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {isAgency && (
          <div className="space-y-4 rounded-xl border border-primary/10 bg-secondary/20 p-4">
            <p className="font-mono-ls text-[11px] tracking-wide text-[#5B7A70]">{t('signup.agencyDetails')}</p>
            <FormInput
              label={t('signup.companyName')}
              name="companyName"
              value={form.agencyProfile.companyName}
              onChange={handleAgencyChange}
              placeholder={t('signup.companyPlaceholder')}
            />
            <FormInput
              label={t('signup.gstNumber')}
              name="gstNumber"
              value={form.agencyProfile.gstNumber}
              onChange={handleAgencyChange}
              placeholder={t('signup.gstPlaceholder')}
              required={false}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <FormInput
                label={t('signup.addressLine')}
                name="line1"
                value={form.agencyProfile.address.line1}
                onChange={handleAgencyAddressChange}
                placeholder={t('signup.addressPlaceholder')}
                required={false}
              />
              <FormInput
                label={t('signup.city')}
                name="city"
                value={form.agencyProfile.address.city}
                onChange={handleAgencyAddressChange}
                placeholder={t('signup.cityPlaceholder')}
                required={false}
              />
              <FormInput
                label={t('signup.state')}
                name="state"
                value={form.agencyProfile.address.state}
                onChange={handleAgencyAddressChange}
                placeholder={t('signup.statePlaceholder')}
                required={false}
              />
              <FormInput
                label={t('signup.pincode')}
                name="pincode"
                value={form.agencyProfile.address.pincode}
                onChange={handleAgencyAddressChange}
                placeholder={t('signup.pincodePlaceholder')}
                required={false}
              />
            </div>
          </div>
        )}

        {!isAgency && (
          <FormInput label={t('signup.fullName')} name="name" value={form.name} onChange={handleChange} placeholder={t('signup.namePlaceholder')} />
        )}
        <FormInput
          label={t('common:form.email')}
          type="email"
          name="email"
          value={form.email}
          onChange={handleChange}
          placeholder={t('login.emailPlaceholder')}
        />
        <FormInput
          label={t('common:form.phone')}
          type="tel"
          name="phone"
          value={form.phone}
          onChange={handleChange}
          placeholder={t('signup.phonePlaceholder')}
        />
        <FormInput
          label={t('common:form.password')}
          type="password"
          name="password"
          value={form.password}
          onChange={handleChange}
          placeholder={t('signup.passwordPlaceholder')}
        />

        {error && (
          <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] rounded-lg bg-accent py-3 font-semibold text-primary transition hover:shadow-glow disabled:opacity-60"
        >
          {loading ? t('signup.creating') : t('signup.createButton')}
        </button>

        <p className="text-center text-xs text-[#5B7A70]">
          {t('signup.hasAccount')}{' '}
          <Link to="/login" className="text-primary hover:underline">
            {t('signup.logInLink')}
          </Link>
        </p>
      </form>
      </AuthLayout>
    </>
  );
};
export default Signup;